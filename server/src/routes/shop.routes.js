import { Router } from 'express';
import { z } from 'zod';
import { authGuard } from '../middleware/authGuard.js';
import { tenantContext } from '../middleware/tenantContext.js';
import { requireRole } from '../middleware/roleGuard.js';
import { Shop } from '../models/Shop.js';
import { User } from '../models/User.js';
import { Membership } from '../models/Membership.js';
import { PasswordResetRequest } from '../models/PasswordResetRequest.js';
import { AuditLog } from '../models/AuditLog.js';
import { sendError, sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authGuard, tenantContext, requireRole('owner'));

router.patch('/settings', async (req, res, next) => {
  try {
    const { name, gstin, receiptFooter, lowStockThreshold, upiId } = z.object({
      name: z.string().trim().min(2).max(120),
      gstin: z.string().trim().max(15),
      receiptFooter: z.string().trim().max(180),
      lowStockThreshold: z.number().int().nonnegative(),
      upiId: z.string().trim().max(60).regex(/^([A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9.-]{1,48})?$/, 'Enter a valid UPI ID like shopname@upi').optional()
    }).parse(req.body);
    const set = {
      name, gstin: gstin.toUpperCase() || null,
      'settings.receiptFooter': receiptFooter,
      'settings.enableGst': Boolean(gstin),
      'settings.lowStockThresholdDefault': lowStockThreshold
    };
    if (upiId !== undefined) set['settings.upiId'] = upiId;
    const shop = await Shop.findOneAndUpdate(
      { shopId: req.tenant.shopId, status: 'active' },
      { $set: set },
      { new: true, runValidators: true }
    );
    if (!shop) return sendError(res, 'The store is unavailable.', 403, 'SHOP_INACTIVE');
    return sendSuccess(res, { name: shop.name, gstin: shop.gstin, settings: shop.settings });
  } catch (error) {
    next(error);
  }
});

router.get('/staff', async (req, res, next) => {
  try {
    const memberships = await Membership.find({ shopId: req.tenant.shopId }).populate('userId', 'name email');
    return sendSuccess(res, memberships.filter(item => item.userId).map(item => ({
      id: item._id, name: item.userId.name, email: item.userId.email,
      role: item.role, status: item.status, permissions: item.permissions
    })));
  } catch (error) {
    next(error);
  }
});

router.post('/staff', async (req, res, next) => {
  let user;
  try {
    const { name, email, password, role } = z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email(),
      password: z.string().min(8).max(72),
      role: z.enum(['cashier', 'manager'])
    }).parse(req.body);
    if (await User.exists({ email })) {
      return sendError(res, 'This email already belongs to an account. Use a new staff email.', 409, 'EMAIL_EXISTS');
    }
    user = await User.create({ name, email, passwordHash: await User.hashPassword(password) });
    const permissions = role === 'manager' ? ['pos:bill', 'inventory:manage', 'reports:view'] : ['pos:bill'];
    const membership = await Membership.create({ shopId: req.tenant.shopId, userId: user._id, role, permissions });
    return sendSuccess(res, { id: membership._id, name, email, role, permissions, status: membership.status }, 'Staff account created', 201);
  } catch (error) {
    if (user) await User.deleteOne({ _id: user._id }).catch(cleanupError => {
      console.error('Could not clean up an incomplete staff account:', cleanupError.message);
    });
    next(error);
  }
});

/**
 * Edit a staff member: rename, change role (resets that role's default
 * permissions), or suspend/reactivate their access to this shop.
 */
router.patch('/staff/:membershipId', async (req, res, next) => {
  try {
    const { name, role, status } = z.object({
      name: z.string().trim().min(2).max(120).optional(),
      role: z.enum(['cashier', 'manager']).optional(),
      status: z.enum(['active', 'suspended']).optional()
    }).parse(req.body);

    const membership = await Membership.findOne({ _id: req.params.membershipId, shopId: req.tenant.shopId });
    if (!membership) {
      return sendError(res, 'Staff member not found in this shop.', 404, 'STAFF_NOT_FOUND');
    }
    if (membership.role === 'owner') {
      return sendError(res, 'The shop owner account cannot be edited here.', 400, 'CANNOT_EDIT_OWNER');
    }
    if (membership.userId.toString() === req.user._id.toString()) {
      return sendError(res, 'You cannot change your own role or access.', 400, 'CANNOT_EDIT_SELF');
    }

    const staffUser = await User.findById(membership.userId);
    if (!staffUser) {
      return sendError(res, 'The staff user account no longer exists.', 404, 'USER_NOT_FOUND');
    }

    if (name && name !== staffUser.name) {
      staffUser.name = name;
      await staffUser.save();
    }
    if (role && role !== membership.role) {
      membership.role = role;
      membership.permissions = role === 'manager' ? ['pos:bill', 'inventory:manage', 'reports:view'] : ['pos:bill'];
    }
    if (status && status !== membership.status) {
      membership.status = status;
    }
    await membership.save();

    await AuditLog.create({
      shopId: req.tenant.shopId,
      userId: req.user._id,
      action: 'staff:updated',
      resourceType: 'membership',
      resourceId: membership._id.toString(),
      details: { staffEmail: staffUser.email, role: membership.role, status: membership.status, renamed: Boolean(name) }
    }).catch((error) => console.error('Could not record the staff update audit event:', error.message));

    return sendSuccess(res, {
      id: membership._id,
      name: staffUser.name,
      email: staffUser.email,
      role: membership.role,
      status: membership.status,
      permissions: membership.permissions
    }, 'Staff member updated');
  } catch (error) {
    next(error);
  }
});

router.get('/password-reset-requests', async (req, res, next) => {
  try {
    const requests = await PasswordResetRequest.find({ shopId: req.tenant.shopId, status: 'pending' }).sort({ createdAt: -1 }).limit(50);
    return sendSuccess(res, requests.map((item) => ({
      id: item._id,
      name: item.name,
      email: item.email,
      requestedAt: item.createdAt
    })));
  } catch (error) {
    next(error);
  }
});

/**
 * Owner issues a new temporary password for a staff member.
 * The plain temporary password is returned exactly once, for the owner to
 * share with the staff member in person or on WhatsApp.
 */
router.post('/staff/:membershipId/reset-password', async (req, res, next) => {
  try {
    const membership = await Membership.findOne({ _id: req.params.membershipId, shopId: req.tenant.shopId });
    if (!membership) {
      return sendError(res, 'Staff member not found in this shop.', 404, 'STAFF_NOT_FOUND');
    }
    if (membership.userId.toString() === req.user._id.toString()) {
      return sendError(res, 'Use Change Password for your own account.', 400, 'USE_CHANGE_PASSWORD');
    }
    const staffUser = await User.findById(membership.userId);
    if (!staffUser) {
      return sendError(res, 'The staff user account no longer exists.', 404, 'USER_NOT_FOUND');
    }
    if (staffUser.isSuperAdmin) {
      return sendError(res, 'This account cannot be reset from here.', 403, 'FORBIDDEN_ACCOUNT');
    }

    const temporaryPassword = `Pos@${Math.floor(10000000 + Math.random() * 90000000)}`;
    staffUser.passwordHash = await User.hashPassword(temporaryPassword);
    await staffUser.save();

    await PasswordResetRequest.updateMany(
      { shopId: req.tenant.shopId, userId: staffUser._id, status: 'pending' },
      { $set: { status: 'resolved', resolvedAt: new Date() } }
    );

    await AuditLog.create({
      shopId: req.tenant.shopId,
      userId: req.user._id,
      action: 'staff:password_reset',
      resourceType: 'user',
      resourceId: staffUser._id.toString(),
      details: { staffEmail: staffUser.email, role: membership.role }
    }).catch((error) => console.error('Could not record the password reset audit event:', error.message));

    return sendSuccess(res, {
      staffName: staffUser.name,
      staffEmail: staffUser.email,
      temporaryPassword
    }, 'Temporary password issued');
  } catch (error) {
    next(error);
  }
});

export default router;
