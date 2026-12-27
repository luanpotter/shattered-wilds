import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		// the build also outputs compiled copies of the tests, which must not run
		include: ['src/**/*.test.{ts,tsx}'],
	},
});
