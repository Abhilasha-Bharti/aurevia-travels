import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Container } from '../../../components/ui/Container';

const FAQS = [
  {
    q: 'What is Aurevia Travels?',
    a: 'Aurevia Travels is a curated travel platform uniting destination discovery with personalized itinerary planning. Instead of forcing fixed templates, our team helps tailor destinations, stays, transfers, and pace around your preferences.',
  },
  {
    q: 'Can I build a trip within my own budget?',
    a: 'Yes. In our Build My Trip planner you can select an approximate total budget and flexible or fixed dates. Our specialists use those parameters to recommend realistic routes and stays aligned with your spend.',
  },
  {
    q: 'Can I book individual travel services?',
    a: 'Individual accommodation, transport, guides, and activities are currently arranged through customized travel inquiries inside our planner while our direct-booking catalogue continues to roll out.',
  },
  {
    q: 'Can I request a customized itinerary?',
    a: 'Yes. You can start from any destination page using "Plan My Trip" or complete the multi-step planner at /build-my-trip to receive a tailored itinerary proposal.',
  },
  {
    q: 'Can I speak with a travel expert?',
    a: 'Every inquiry submitted through the planner or destination inquiry modal is reviewed by a real Aurevia travel specialist who follows up with you directly.',
  },
  {
    q: 'How do I submit a travel inquiry?',
    a: 'Use the quick planning bar in the hero, click "Plan My Trip" on any destination page, or visit the Build My Trip flow to submit your preferences, dates, and contact information.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className="py-20 sm:py-24 bg-[#F8F6F0] text-[#171A20] border-b border-[#E5DFD3] scroll-mt-20"
    >
      <Container>
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <span className="text-[#B8952A] font-semibold tracking-[0.25em] uppercase text-xs mb-2.5 block">
              Common Questions
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#0B2345]">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-[#E5DFD3] border-y border-[#E5DFD3] bg-white">
            {FAQS.map((item, idx) => {
              const isOpen = openIndex === idx;
              const panelId = `faq-panel-${idx}`;

              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[#FAF8F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
                  >
                    <span className="font-heading text-lg font-semibold text-[#0B2345]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 flex-shrink-0 text-[#B8952A] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      className="px-6 pb-5 text-sm sm:text-base text-[#52565E] leading-relaxed"
                    >
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
