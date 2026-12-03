import { loadConfig } from '../src/config';

export const testConfig = loadConfig({
  JWT_SECRET: 'test-secret-that-is-long-enough',
  APP_URL: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://unused',
});

// "Amazing Grace" (John Newton, 1779) is in the public domain.
export const AMAZING_GRACE = `{title: Amazing Grace}
{key: G}

Verse 1
A[G]mazing [G7]grace, how [C]sweet the [G]sound
That [G]saved a wretch like [D]me

Chorus
I [G]once was [G7]lost, but [C]now am [G]found
Was [Em]blind but [D]now I [G]see
`;
