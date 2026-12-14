import { getErrorMessage } from "../utils/errors";
import { API_URL } from "../utils/config";
import axios from "axios";
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import Alert from "./Alert";

interface Review {
  id?: number;
  customer_name: string;
  rating: number;
  comment: string;
}

const EMPTY_REVIEW: Review = { customer_name: "", rating: 5, comment: "" };

const STAR_PATH =
  "M20.924 7.625a1.523 1.523 0 0 0-1.238-1.044l-5.051-.734-2.259-4.577a1.534 1.534 0 0 0-2.752 0L7.365 5.847l-5.051.734A1.535 1.535 0 0 0 1.463 9.2l3.656 3.563-.863 5.031a1.532 1.532 0 0 0 2.226 1.616L11 17.033l4.518 2.375a1.534 1.534 0 0 0 2.226-1.617l-.863-5.03L20.537 9.2a1.523 1.523 0 0 0 .387-1.575Z";

const Stars: React.FC<{ rating: number; size?: string }> = ({ rating, size = "w-4 h-4" }) => (
  <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <svg
        key={star}
        className={`${size} ${star <= Math.round(rating) ? "text-yellow-300" : "text-gray-300"}`}
        aria-hidden="true"
        fill="currentColor"
        viewBox="0 0 22 20"
      >
        <path d={STAR_PATH} />
      </svg>
    ))}
  </div>
);

export default function Review(): React.ReactElement {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [newReview, setNewReview] = useState<Review>(EMPTY_REVIEW);
  const [alertInfo, setAlertInfo] = useState<{
    type: "danger" | "success";
    message: string;
  } | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    try {
      const response = await axios.get(`${API_URL}/reviews`);
      setReviews(response.data);
    } catch (err) {
      console.error("Error fetching reviews:", err);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setNewReview((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    const review = {
      ...newReview,
      customer_name: newReview.customer_name.trim(),
      comment: newReview.comment.trim(),
    };
    if (!review.customer_name || !review.comment) {
      setAlertInfo({ type: "danger", message: "Please fill in your name and a comment." });
      return;
    }
    setIsSubmitting(true);
    try {
      await axios.post(`${API_URL}/reviews`, review);
      setNewReview(EMPTY_REVIEW);
      fetchReviews();
      setAlertInfo({ type: "success", message: "Review submitted successfully!" });
    } catch (error) {
      console.error("Error submitting review:", error);
      setAlertInfo({ type: "danger", message: getErrorMessage(error, "Failed to submit review! please try again.") });
    } finally {
      setIsSubmitting(false);
    }
  };

  const scroll = (offset: number) => {
    scrollContainerRef.current?.scrollBy({ left: offset, behavior: "smooth" });
  };

  const averageRating =
    reviews.length > 0
      ? // Clamp, so a bad row can never push the average outside 1-5.
        reviews.reduce((sum, review) => sum + Math.min(5, Math.max(1, Number(review.rating) || 1)), 0) /
        reviews.length
      : 0;

  const arrowButton = (direction: "left" | "right") => (
    <button
      type="button"
      onClick={() => scroll(direction === "left" ? -340 : 340)}
      aria-label={direction === "left" ? "Previous reviews" : "Next reviews"}
      className="flex items-center justify-center w-10 h-10 bg-white border border-gray-200 rounded-full shadow-sm hover:border-cyan-700 hover:text-cyan-700"
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={direction === "left" ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  );

  return (
    <section id="reviews" className="bg-gray-100 py-20 scroll-mt-16">
      <div className="max-w-screen-xl mx-auto px-4">
        <div className="text-center mb-12">
          <p className="mb-3 text-xs font-semibold tracking-[0.3em] uppercase text-cyan-700">
            Testimonials
          </p>
          <h2 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-cyan-400 via-cyan-500 to-cyan-600 inline-block text-transparent bg-clip-text">
            Customer Reviews
          </h2>
        </div>

        {alertInfo && (
          <Alert type={alertInfo.type} message={alertInfo.message} onClose={() => setAlertInfo(null)} />
        )}

        <div className="grid gap-8 lg:grid-cols-5">
          {/* Summary + form */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center gap-5 p-6 bg-white rounded-2xl shadow-sm">
              <p className="text-5xl font-bold text-gray-900">{averageRating.toFixed(1)}</p>
              <div>
                <Stars rating={averageRating} size="w-5 h-5" />
                <p className="mt-1 text-sm text-gray-600">
                  Based on {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 bg-white rounded-2xl shadow-sm space-y-4">
              <h3 className="text-lg font-semibold text-gray-900">Share your experience</h3>
              <div>
                <label htmlFor="customer_name" className="block mb-1 text-sm font-semibold text-gray-700">
                  Name
                </label>
                <input
                  type="text"
                  id="customer_name"
                  name="customer_name"
                  value={newReview.customer_name}
                  onChange={handleInputChange}
                  maxLength={100}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              <fieldset>
                <legend className="block mb-1 text-sm font-semibold text-gray-700">Rating</legend>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => setNewReview((prev) => ({ ...prev, rating }))}
                      aria-label={`${rating} star${rating > 1 ? "s" : ""}`}
                      aria-pressed={rating === newReview.rating}
                      className="focus:outline-none focus:ring-2 focus:ring-cyan-500 rounded"
                    >
                      <svg
                        className={`w-7 h-7 ${rating <= newReview.rating ? "text-yellow-300" : "text-gray-300"}`}
                        aria-hidden="true"
                        fill="currentColor"
                        viewBox="0 0 22 20"
                      >
                        <path d={STAR_PATH} />
                      </svg>
                    </button>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="comment" className="block mb-1 text-sm font-semibold text-gray-700">
                  Comment
                </label>
                <textarea
                  id="comment"
                  name="comment"
                  value={newReview.comment}
                  onChange={handleInputChange}
                  maxLength={255}
                  required
                  rows={3}
                  aria-describedby="comment-count"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
                <p id="comment-count" className="mt-1 text-xs text-right text-gray-500">
                  {newReview.comment.length}/255
                </p>
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 disabled:opacity-60 text-sm font-semibold tracking-[0.15em] uppercase text-white bg-gradient-to-r from-cyan-400 via-cyan-500 to-cyan-600 rounded-full hover:bg-gradient-to-br focus:outline-none focus:ring-2 focus:ring-cyan-300"
              >
                Submit Review
              </button>
            </form>
          </div>

          {/* Review cards */}
          <div className="lg:col-span-3 min-w-0">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-gray-600">What our clients say</p>
              <div className="flex gap-2">
                {arrowButton("left")}
                {arrowButton("right")}
              </div>
            </div>
            {reviews.length === 0 ? (
              <p className="p-6 text-sm text-gray-600 bg-white rounded-2xl">No reviews yet. Be the first!</p>
            ) : (
              <div
                ref={scrollContainerRef}
                className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 hide-scrollbar"
              >
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className="snap-start flex-shrink-0 w-80 p-6 bg-white rounded-2xl shadow-sm flex flex-col"
                  >
                    <svg className="w-8 h-8 mb-4 text-cyan-200" fill="currentColor" viewBox="0 0 32 32" aria-hidden="true">
                      <path d="M9.333 8C5.6 9.6 3 13.333 3 17.6V24h8v-8H7.2c0-2.933 1.6-5.333 4.133-6.667L9.333 8zm14 0C19.6 9.6 17 13.333 17 17.6V24h8v-8h-3.8c0-2.933 1.6-5.333 4.133-6.667L23.333 8z" />
                    </svg>
                    <p className="flex-1 text-gray-700">{review.comment}</p>
                    <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
                      <p className="font-semibold text-gray-900">{review.customer_name}</p>
                      <Stars rating={review.rating} />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
