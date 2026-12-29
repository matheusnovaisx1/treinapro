import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  ...nextVitals,
  {
    // O projeto não tinha ESLint configurado antes do Next.js 16. Estas regras
    // apontam código que já existia; ficam como aviso até ele ser ajustado.
    rules: {
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react/no-unescaped-entities': 'warn',
    },
  },
  globalIgnores(['.next/**', 'ios/**', 'native-www/**', 'next-env.d.ts']),
]);
