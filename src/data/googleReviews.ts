/**
 * Curated, build-time snapshot of selected reviews from TEONOX's Google
 * Business Profile. No runtime fetch, API key or third-party script.
 *
 * When the Google listing changes, update the review entries here.
 */
export interface GoogleReview {
  id: string;
  author: string;
  rating: number;
  text: string;
}

export const GOOGLE_REVIEWS: GoogleReview[] = [
  {
    id: 'gaurav-saini',
    author: 'Gaurav Saini',
    rating: 5,
    text: 'I attended a workshop at Teonox and really enjoyed the experience. What I liked most was that the session was practical rather than just theoretical. I learned useful concepts around digital marketing and AI that I can actually apply. The trainers explained everything in a simple and easy-to-understand way.',
  },
  {
    id: 'ask-de-tanny',
    author: 'Ask de tanny',
    rating: 5,
    text: 'I attended the Teonox workshop mainly to understand how AI can be used in marketing, and it was a great learning experience. I discovered several practical ways AI can make marketing work faster and more effective. Definitely took away some useful ideas from the session.',
  },
  {
    id: 'hitesh-chhatralia',
    author: 'Hitesh Chhatralia',
    rating: 5,
    text: 'Excellent institute for learning Digital Marketing, AI, and Business with a practical, industry-focused approach. Great trainers, hands-on learning, and real career guidance. Highly recommended!',
  },
  {
    id: 'dynamo-deepak-gour',
    author: 'Dynamo Deepak Gour',
    rating: 5,
    text: 'This company is full of passion and excitement. Their team excels at implementing results-driven plans and campaigns. They ensure that your brand receives the finest value and results. Thank you, Teonox.',
  },
  {
    id: 'achala-pathak',
    author: 'Achala Pathak',
    rating: 5,
    text: 'This is really the best digital marketing company I have seen ever. My experience is awesome I would definitely recommend anyone who is looking for the digital marketing services.',
  },
  {
    id: 'priyanka-ghodke',
    author: 'Priyanka Ghodke',
    rating: 5,
    text: 'Fantastic digital marketing expertise from Teonox. Highly satisfied!',
  },
];
