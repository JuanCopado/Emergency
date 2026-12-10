// Audit harness only: permit the real path of a shared dependency directory in an isolated worktree.
import {realpathSync} from 'node:fs';
import base from './vite.config';
import {defineConfig,mergeConfig} from 'vitest/config';
export default defineConfig(env=>mergeConfig(typeof base==='function'?base(env):base,{server:{fs:{allow:['.','../clinical/modules',realpathSync(new URL('./node_modules',import.meta.url))]}}}));
