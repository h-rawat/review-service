const express = require('express');
const { body, param, validationResult } = require('express-validator');
const authenticateToken = require('../middleware/authMiddleware');
const Review = require('../models/Review');

const router = express.Router();

/**
 * @route POST /api/reviews
 * @desc Create a new review (authenticated)
 * @access Private
 */
router.post(
    '/',
    authenticateToken,
    [
        body('productId').isMongoId().withMessage('Valid productId required'),
        body('rating')
            .isInt({ min: 1, max: 5 })
            .withMessage('Rating must be an integer between 1 and 5'),
        body('comment').optional().isString(),
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { productId, rating, comment } = req.body;

            // Optional: enforce one review per user per product?
            const existingReview = await Review.findOne({
                productId,
                userId: req.user.userId,
            });
            if (existingReview) {
                return res.status(400).json({ message: 'You have already reviewed this product' });
            }

            const review = new Review({
                productId,
                userId: req.user.userId,
                rating,
                comment,
            });

            await review.save();

            // Optional: notify notification service of new review here

            res.status(201).json(review);
        } catch (error) {
            next(error);
        }
    }
);

/**
 * @route GET /api/reviews/product/:productId
 * @desc Get all reviews for a product (public)
 * @access Public
 */
router.get(
    '/product/:productId',
    [
        param('productId').isMongoId().withMessage('Valid productId required'),
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const reviews = await Review.find({ productId: req.params.productId }).sort({ createdAt: -1 });
            res.json(reviews);
        } catch (error) {
            next(error);
        }
    }
);

/**
 * @route PUT /api/reviews/:id
 * @desc Update a review (authenticated, owner only)
 * @access Private
 */
router.put(
    '/:id',
    authenticateToken,
    [
        param('id').isMongoId().withMessage('Valid review ID required'),
        body('rating')
            .optional()
            .isInt({ min: 1, max: 5 })
            .withMessage('Rating must be an integer between 1 and 5'),
        body('comment').optional().isString(),
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const review = await Review.findById(req.params.id);
            if (!review) {
                return res.status(404).json({ message: 'Review not found' });
            }

            if (review.userId.toString() !== req.user.userId) {
                return res.status(403).json({ message: 'Not authorized to update this review' });
            }

            if (req.body.rating !== undefined) review.rating = req.body.rating;
            if (req.body.comment !== undefined) review.comment = req.body.comment;

            await review.save();

            res.json(review);
        } catch (error) {
            next(error);
        }
    }
);

/**
 * @route DELETE /api/reviews/:id
 * @desc Delete a review (authenticated, owner only)
 * @access Private
 */
router.delete(
    '/:id',
    authenticateToken,
    [
        param('id').isMongoId().withMessage('Valid review ID required'),
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const review = await Review.findById(req.params.id);
            if (!review) {
                return res.status(404).json({ message: 'Review not found' });
            }

            if (review.userId.toString() !== req.user.userId) {
                return res.status(403).json({ message: 'Not authorized to delete this review' });
            }

            await review.deleteOne();

            res.json({ message: 'Review deleted' });
        } catch (error) {
            next(error);
        }
    }
);

module.exports = router;
