const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../config/db');
const { User } = require('../modules/auth/user.model');

async function seedAdmin() {
  const name = process.env.SEED_ADMIN_NAME || 'DeployLog Admin';
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@deploylog.local').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';

  await connectDB();

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'ADMIN') {
      existing.role = 'ADMIN';
      await existing.save();
      console.log(`Updated existing user ${email} to ADMIN.`);
    } else {
      console.log(`Admin user ${email} already exists.`);
    }
  } else {
    const hashedPassword = await bcrypt.hash(password, 12);
    await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'ADMIN',
    });
    console.log(`Created ADMIN user: ${email}`);
  }

  await disconnectDB();
}

seedAdmin().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
