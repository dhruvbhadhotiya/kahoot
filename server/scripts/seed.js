import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { User } from '../src/models/user.model.js';
import { ROLES } from '../src/config/constants.js';

export const DEMO_USERS = [
  {
    name: 'Admin',
    email: 'admin@demo.com',
    password: 'Admin@123',
    role: ROLES.ADMIN,
  },
  {
    name: 'Ms. Sharma',
    email: 'host1@demo.com',
    password: 'Host@123',
    role: ROLES.HOST,
  },
  {
    name: 'Mr. Rao',
    email: 'host2@demo.com',
    password: 'Host@123',
    role: ROLES.HOST,
  },
];

/**
 * Idempotent demo seed. Quizzes and finished games are added in M7.
 * @param {{ reset?: boolean, quiet?: boolean }} options
 */
export const seed = async ({ reset = false, quiet = false } = {}) => {
  if (reset) {
    await User.deleteMany({ email: { $in: DEMO_USERS.map((user) => user.email) } });
  }

  let created = 0;
  let skipped = 0;

  for (const demo of DEMO_USERS) {
    const existing = await User.findOne({ email: demo.email }).select('_id');
    if (existing) {
      skipped += 1;
      continue;
    }
    const passwordHash = await bcrypt.hash(demo.password, 10);
    await User.create({
      name: demo.name,
      email: demo.email,
      passwordHash,
      role: demo.role,
    });
    created += 1;
  }

  if (!quiet) {
    console.log(
      `[seed] users: ${created} created, ${skipped} already present. ` +
        'Demo logins: admin@demo.com / Admin@123, host1@demo.com / Host@123',
    );
  }

  return { created, skipped };
};

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const run = async () => {
    const { connectDB, disconnectDB } = await import('../src/config/db.js');
    const mode = await connectDB();
    console.log(`[seed] connected (${mode})`);
    await seed({ reset: process.argv.includes('--reset') });
    await disconnectDB();
    console.log('[seed] done');
  };

  run().catch((error) => {
    console.error('[seed] failed:', error);
    process.exitCode = 1;
  });
}
