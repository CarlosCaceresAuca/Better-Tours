import json, time
from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from core.assistant import search
from core.models import Establishment
from django.test import override_settings

class Command(BaseCommand):
    help="Evalúa el buscador sobre registros de demo; --ai consume cuota de Gemini."
    def add_arguments(self,parser): parser.add_argument("--ai",action="store_true")
    @override_settings(SHOW_SAMPLE_DATA=True)
    def handle(self,*args,**options):
        if not settings.DEMO_MODE: raise CommandError("Evaluación diseñada para el catálogo demo.")
        bike=Establishment.objects.get(name="Pedal del Valle",provenance="demo").id
        food=Establishment.objects.get(name="Mesa Chapaca",provenance="demo").id
        bus=Establishment.objects.get(name="Traslados del Sur",provenance="demo").id
        cases=[("Busco un contacto de alquiler de bicicletas",[bike]),("quiero un contato de bici",[bike]),("Restaurante para almorzar",[food]),("Necesito transporte para mi grupo",[bus]),("Alquiler de helicóptero",[])]
        rows=[]
        for query,expected in cases:
            start=time.perf_counter();result=search(query,use_ai=options["ai"])
            rows.append({"query":query,"expected":expected,"ids":result["ids"],"mode":result["mode"],"correct":set(result["ids"])==set(expected),"latencyMs":round((time.perf_counter()-start)*1000),"fallback":result["fallback"]})
            if options["ai"]: time.sleep(4)
        report={"catalog":"Demo local, 6 servicios demo y referencias públicas","aiRequested":options["ai"],"executedWithGemini":sum(r["mode"]=="gemini" for r in rows),"correct":sum(r["correct"] for r in rows),"total":len(rows),"note":"Casos sintéticos. No valida impacto con agencias ni precisión universal.","results":rows}
        path=settings.ROOT/"test-results"/("rutasync-search-ai.json" if options["ai"] else "rutasync-search-local.json")
        path.parent.mkdir(exist_ok=True);path.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf8")
        self.stdout.write(json.dumps({k:v for k,v in report.items() if k!="results"},ensure_ascii=True))

