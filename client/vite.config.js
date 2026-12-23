import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: (moduleId) => {
                const normalizedId = moduleId.replaceAll('\\', '/')
                const fileName = normalizedId.split('/').at(-1)
                return normalizedId.includes('/services/curriculum/') && fileName?.endsWith('Curriculum.js')
                  ? `curriculum-${fileName.slice(0, -3)}`
                  : null
              },
              test: (moduleId) => {
                const normalizedId = moduleId.replaceAll('\\', '/')
                return normalizedId.includes('/services/curriculum/') && normalizedId.endsWith('Curriculum.js')
              },
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
