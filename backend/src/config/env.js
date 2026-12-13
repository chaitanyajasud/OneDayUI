import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

const environmentPath = fileURLToPath(new URL('../../.env', import.meta.url));
dotenv.config({ path: environmentPath });