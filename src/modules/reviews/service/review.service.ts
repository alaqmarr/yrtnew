import { cacheDelPrefix, cacheGetOrSet } from "@/infrastructure/cache/cache.service";
import { reviewRepository } from "../repository/review.repository";
import { Review, CreateReviewDto, ReviewStats } from "../domain/review.entity";

const CACHE_PREFIX = "yrt:v1:reviews:";

export class ReviewService {
  async getPublishedReviews(minRating?: number): Promise<Review[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}published:${minRating || "all"}`, 300, () =>
      reviewRepository.findAll({ publishedOnly: true, minRating })
    );
  }

  async getFeaturedReviews(limit = 6): Promise<Review[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}featured:${limit}`, 300, async () => {
      const fiveStar = await reviewRepository.findAll({
        publishedOnly: true,
        minRating: 5,
      });
      const rich = fiveStar.filter((r) => (r.comment || "").trim().length >= 60);
      if (rich.length >= limit) return rich.slice(0, limit);
      if (fiveStar.length >= limit) {
        const seen = new Set(rich.map((r) => r.id));
        return [...rich, ...fiveStar.filter((r) => !seen.has(r.id))].slice(0, limit);
      }
      return reviewRepository.findAll({ publishedOnly: true, limit });
    });
  }

  async getAllReviews(): Promise<Review[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}all`, 120, () =>
      reviewRepository.findAll()
    );
  }

  async getReviewStats(): Promise<ReviewStats> {
    return cacheGetOrSet(`${CACHE_PREFIX}stats`, 300, () =>
      reviewRepository.getStats()
    );
  }

  async submitReview(data: CreateReviewDto): Promise<Review> {
    if (!data.author_name || !data.comment) {
      throw new Error("Author name and comment are required");
    }
    if (data.rating < 1 || data.rating > 5) {
      throw new Error("Rating must be between 1 and 5");
    }
    const created = await reviewRepository.create(data);
    await cacheDelPrefix(CACHE_PREFIX);
    return created;
  }

  async togglePublish(id: string, isPublished: boolean): Promise<Review> {
    const updated = await reviewRepository.togglePublish(id, isPublished);
    await cacheDelPrefix(CACHE_PREFIX);
    return updated;
  }

  async deleteReview(id: string): Promise<boolean> {
    const deleted = await reviewRepository.delete(id);
    if (deleted) await cacheDelPrefix(CACHE_PREFIX);
    return deleted;
  }

  /**
   * Sync reviews from Google Places API if credentials are provided
   */
  async syncGoogleReviews(): Promise<{ synced: number; message: string }> {
    const apiKey = process.env.GOOGLE_PLACES_API_KEY;
    const placeId = process.env.GOOGLE_PLACE_ID;

    if (!apiKey || !placeId) {
      return { synced: 0, message: "Google Places API key or Place ID not configured in environment" };
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=name,rating,reviews,user_ratings_total&key=${apiKey}`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.result?.reviews) {
        const existingReviews = await reviewRepository.findAll();
        let count = 0;
        for (const gr of data.result.reviews) {
          if (!gr.text || !gr.author_name) continue;
          const isDuplicate = existingReviews.some(
            (r) =>
              r.source === "Google" &&
              r.author_name.toLowerCase() === gr.author_name.toLowerCase() &&
              r.comment.trim() === gr.text.trim()
          );
          if (isDuplicate) continue;

          await reviewRepository.create({
            author_name: gr.author_name,
            author_avatar: gr.profile_photo_url,
            rating: gr.rating,
            comment: gr.text,
            source: "Google",
            trip_type: "Google Verified Traveler",
          });
          count++;
        }
        if (count > 0) await cacheDelPrefix(CACHE_PREFIX);
        return {
          synced: count,
          message:
            count > 0
              ? `Successfully synced ${count} new reviews from Google Places`
              : "All Google Places reviews are already synced and up to date.",
        };
      }
      return { synced: 0, message: "No new reviews returned from Google Places API" };
    } catch (err) {
      return { synced: 0, message: `Failed to fetch from Google Places: ${(err as Error).message}` };
    }
  }
}

export const reviewService = new ReviewService();
