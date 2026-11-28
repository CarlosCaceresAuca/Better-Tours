// Read-only project check; OAuth tokens remain in memory and are never printed.
const path = require('node:path');
async function main() {
  const cli = process.argv[2];
  if (!cli) throw new Error('Indica el directorio de firebase-tools instalado.');
  const auth = require(path.join(cli, 'lib/auth.js'));
  const account = auth.getGlobalDefaultAccount();
  if (!account || account.user.email !== 'galahad2ds@gmail.com') throw new Error('Selecciona la cuenta Galahad en Firebase CLI.');
  const token = await auth.getAccessToken(account.tokens.refresh_token, ['https://www.googleapis.com/auth/cloud-platform']);
  for (const endpoint of ['config', 'defaultSupportedIdpConfigs/google.com']) {
    const response = await fetch('https://identitytoolkit.googleapis.com/admin/v2/projects/bettertours-alfa/' + endpoint, {
      headers: { Authorization: 'Bearer ' + token.access_token }
    });
    const body = await response.json();
    if (!response.ok) { console.log(JSON.stringify({ endpoint, status: response.status, reason: body.error?.status })); continue; }
    console.log(JSON.stringify(endpoint === 'config'
      ? { endpoint, emailEnabled: body.signIn?.email?.enabled ?? false, passwordRequired: body.signIn?.email?.passwordRequired, authorizedDomains: body.authorizedDomains }
      : { endpoint, googleEnabled: body.enabled ?? false }));
  }
}
main().catch(() => { console.error('No fue posible comprobar Authentication. Revisa la sesión CLI y los permisos.'); process.exitCode = 1; });
