'use client';

import { Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { FadeInWhenVisible } from '@/components/landing/motion/fade-in-when-visible';

// Real customer testimonials from the company website. Five-star reviews
// of Sri Tirumala Housing, paraphrased lightly for clarity.
const testimonials = [
  {
    quote:
      'A trusted real estate company in Telangana. Nice staff members — really worthwhile for the money. Buying a plot here was the right decision.',
    name: 'Huda Fatima',
    role: 'Plot Owner',
    company: 'ARKP, Hyderabad',
    initials: 'HF',
  },
  {
    quote:
      'A very old, well-established company. The kind of place where middle-class families can easily buy a piece of land — that’s rare to find today.',
    name: 'Vedantam Srinivas',
    role: 'Plot Owner',
    company: 'AM Nagar, Nalgonda',
    initials: 'VS',
  },
  {
    quote:
      'Very thankful to Sri Tirumala Housing. I own a plot today because of their easy installment plan. No bank loan, no interest. Genuinely life-changing.',
    name: 'Jameela Bege',
    role: 'Plot Owner',
    company: 'Hyderabad',
    initials: 'JB',
  },
];

export function TestimonialsSection() {
  return (
    <section id="testimonials" className="bg-white py-20">
      <div className="mx-auto max-w-7xl px-6">
        <FadeInWhenVisible>
          <div className="text-center">
            <Badge variant="secondary" className="text-sm">
              Customer Stories
            </Badge>
            <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
              2.3 Lakh Families Trust Us. Here&rsquo;s Why.
            </h2>
          </div>
        </FadeInWhenVisible>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((t, i) => (
            <FadeInWhenVisible key={t.name} delay={i * 0.1}>
              <Card className="h-full">
                <CardContent className="pt-6">
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <Star
                        key={j}
                        className="fill-brand-yellow-400 text-brand-yellow-400 size-4"
                      />
                    ))}
                  </div>
                  <blockquote className="mt-4 text-sm leading-relaxed text-neutral-700">
                    &ldquo;{t.quote}&rdquo;
                  </blockquote>
                </CardContent>
                <CardFooter>
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarFallback className="bg-brand-red-100 text-brand-red-700 text-xs font-medium">
                        {t.initials}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium text-neutral-900">{t.name}</p>
                      <p className="text-xs text-neutral-500">
                        {t.role}, {t.company}
                      </p>
                    </div>
                  </div>
                </CardFooter>
              </Card>
            </FadeInWhenVisible>
          ))}
        </div>
      </div>
    </section>
  );
}
