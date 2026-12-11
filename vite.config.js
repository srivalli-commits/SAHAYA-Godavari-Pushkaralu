import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({plugins:[react()],base:'/SAHAYA-Godavari-Pushkaralu/',server:{proxy:{'/api':'http://localhost:4000','/health':'http://localhost:4000'}}});
