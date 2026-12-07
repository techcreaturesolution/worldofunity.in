import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { INDIAN_STATES } from '../models/constants.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';
import { publicUser, User } from '../models/User.js';
import { HttpError } from '../utils/httpError.js';

const r = Router();

export const addressInput = z.object({
  label: z.string().trim().max(30).default('Home'),
  name: z.string().trim().min(2).max(80),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number'),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).default(''),
  landmark: z.string().trim().max(100).default(''),
  city: z.string().trim().min(2).max(80),
  state: z.enum(INDIAN_STATES as [string, ...string[]]),
  pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode'),
  isDefault: z.boolean().default(false),
});

r.get('/profile', async (req, res) => {
  res.json({ user: publicUser(req.user), addresses: req.user.addresses });
});

r.put('/profile', async (req, res) => {
  const body = z.object({ name: z.string().trim().min(2).max(80) }).parse(req.body);
  req.user.name = body.name;
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

r.post('/addresses', async (req, res) => {
  const body = addressInput.parse(req.body);
  if (body.isDefault || !req.user.addresses.length) {
    req.user.addresses.forEach((a) => (a.isDefault = false));
    body.isDefault = true;
  }
  req.user.addresses.push(body);
  await req.user.save();
  res.status(201).json({ addresses: req.user.addresses });
});

r.put('/addresses/:id', async (req, res) => {
  const body = addressInput.parse(req.body);
  const a = req.user.addresses.id(req.params.id);
  if (!a) throw new HttpError(404, 'Address not found');
  if (body.isDefault) req.user.addresses.forEach((x) => (x.isDefault = false));
  a.set(body);
  await req.user.save();
  res.json({ addresses: req.user.addresses });
});

r.delete('/addresses/:id', async (req, res) => {
  const a = req.user.addresses.id(req.params.id);
  if (!a) throw new HttpError(404, 'Address not found');
  const wasDefault = a.isDefault;
  a.deleteOne();
  if (wasDefault && req.user.addresses[0]) req.user.addresses[0].isDefault = true;
  await req.user.save();
  res.json({ addresses: req.user.addresses });
});

r.get('/wishlist', async (req, res) => {
  const items = await Product.find({ _id: { $in: req.user.wishlist }, isActive: true, onlineVisible: true }).select('name slug images variants.price variants.mrp variants.sku ratingAvg ratingCount').lean();
  res.json({ items, ids: req.user.wishlist.map(String) });
});

r.post('/wishlist/:productId', async (req, res) => {
  const id = String(req.params.productId);
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid id');
  const has = req.user.wishlist.some((w) => String(w) === id);
  await User.updateOne({ _id: req.user._id }, has ? { $pull: { wishlist: id } } : { $addToSet: { wishlist: id } });
  res.json({ inWishlist: !has });
});

r.post('/reviews', async (req, res) => {
  const body = z.object({ product: z.string(), rating: z.number().int().min(1).max(5), title: z.string().trim().max(100).default(''), comment: z.string().trim().max(2000).default('') }).parse(req.body);
  const product = await Product.findById(body.product);
  if (!product) throw new HttpError(404, 'Product not found');
  const bought = await Order.exists({ user: req.user._id, 'items.product': product._id, status: { $in: ['delivered', 'completed', 'returned'] } });
  const review = await Review.findOneAndUpdate(
    { product: product._id, user: req.user._id },
    { $set: { ...body, product: product._id, userName: req.user.name, verifiedPurchase: Boolean(bought), status: 'pending' } },
    { upsert: true, returnDocument: 'after' },
  );
  res.status(201).json({ review, message: 'Thanks! Your review will appear after moderation.' });
});

export default r;
