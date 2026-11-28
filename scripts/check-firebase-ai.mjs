import {initializeApp} from 'firebase/app';
import {getAI,GoogleAIBackend,getGenerativeModel} from 'firebase/ai';
import {readFile} from 'node:fs/promises';
const config=JSON.parse(await readFile(new URL('../firebase-client.config.json',import.meta.url),'utf8'));
try{const model=getGenerativeModel(getAI(initializeApp(config),{backend:new GoogleAIBackend()}),{model:'gemini-3.5-flash-lite',generationConfig:{maxOutputTokens:40}});const result=await model.generateContent('Responde solamente: Better Tours conectado');console.log(result.response.text())}catch(e){console.error(e.code+': '+e.message);process.exitCode=1}
