import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';

const env = 'apps/api/.env';

function rodar(titulo, comando, dica) {
  console.log(`\n▶ ${titulo}`);
  const { status } = spawnSync(comando, { stdio: 'inherit', shell: true });
  if (status !== 0) {
    console.error(`\n✖ Falhou: ${titulo}`);
    if (dica) console.error(dica);
    process.exit(status ?? 1);
  }
}

if (!existsSync(env)) {
  copyFileSync('apps/api/.env.example', env);
  console.log(`▶ Criado ${env} a partir do .env.example`);
}

if (!existsSync('node_modules')) rodar('Instalando dependências', 'npm install');

rodar(
  'Subindo o banco (Docker)',
  'npm run db:up',
  'Abra o Docker Desktop e rode o comando de novo.',
);
rodar('Aplicando as migrations', 'npm run db:deploy');

const temAdmin = /^ADMIN_USUARIO=\S+/m.test(readFileSync(env, 'utf8'));
if (temAdmin) rodar('Conferindo o administrador', 'npm run db:seed');
else console.log(`\n▶ Administrador não configurado: preencha ADMIN_* em ${env} para criá-lo.`);

rodar('Iniciando site e API', 'npm run dev');
