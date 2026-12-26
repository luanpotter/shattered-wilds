/** The validation library, set up for this package. Always import it from here. */

import * as z from 'zod/mini';
import en from 'zod/v4/locales/en.js';

// the mini version has no error messages by default
z.config(en());

export { z };
