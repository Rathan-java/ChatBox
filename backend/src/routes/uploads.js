const express = require('express');
const cloudinary = require('cloudinary').v2;
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const FOLDER = 'chatroom';

router.post('/sign', requireAuth, (req, res, next) => {
  try {
    const { resourceType } = req.body || {};
    if (!['image', 'video'].includes(resourceType)) {
      const e = new Error('resourceType must be image or video');
      e.status = 400;
      throw e;
    }
    const timestamp = Math.round(Date.now() / 1000);
    const paramsToSign = { folder: FOLDER, timestamp };
    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.CLOUDINARY_API_SECRET
    );
    res.json({
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      timestamp,
      folder: FOLDER,
      signature,
      resourceType,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
