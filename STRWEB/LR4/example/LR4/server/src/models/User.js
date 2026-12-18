import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { USERNAME_RE, USERNAME_HINT, EMAIL_RE, PASSWORD_RE, PASSWORD_HINT } from '../../../shared/rules.js';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Укажите логин'],
      unique: true,
      trim: true,
      match: [USERNAME_RE, USERNAME_HINT],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [EMAIL_RE, 'Некорректный e-mail'],
      unique: true,
      sparse: true,
    },
    displayName: { type: String, trim: true, maxlength: [80, 'Имя не длиннее 80 символов'] },
    passwordHash: { type: String, select: false },
    googleId: { type: String, unique: true, sparse: true, select: false },
    avatarUrl: { type: String, trim: true },
    provider: { type: String, enum: ['local', 'google'], default: 'local' },
  },
  { timestamps: true },
);

userSchema.methods.setPassword = async function setPassword(password) {
  if (!PASSWORD_RE.test(password || '')) {
    const err = new mongoose.Error.ValidationError();
    err.addError('password', new mongoose.Error.ValidatorError({ path: 'password', message: PASSWORD_HINT }));
    throw err;
  }
  this.passwordHash = await bcrypt.hash(password, 10);
};

userSchema.methods.checkPassword = function checkPassword(password) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    username: this.username,
    email: this.email,
    displayName: this.displayName || this.username,
    avatarUrl: this.avatarUrl,
    provider: this.provider,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);
