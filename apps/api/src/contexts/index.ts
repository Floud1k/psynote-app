import type { Type } from '@nestjs/common';
import { PracticeModule } from './practice/practice.module.js';

/** Feature contexts registered in the application (identity/billing/audit/system are core). */
export const CONTEXT_MODULES: Type[] = [PracticeModule];
