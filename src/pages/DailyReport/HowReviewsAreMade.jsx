import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SEO from '../../components/SEO/index.jsx';
import {
  HOW_REVIEWS_ARE_MADE_PATH,
  howReviewsAreMadeCopy,
} from './howReviewsAreMadeCopy.js';

function Quote({ children }) {
  return (
    <blockquote className="border-l-2 border-gray-200 pl-3 text-sm leading-relaxed text-gray-700 break-keep">
      {children}
    </blockquote>
  );
}

function CaseCard({ item, changeLabel }) {
  return (
    <article className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-bold text-gray-900 break-keep">{item.step}</h3>
      <div className="mt-3 space-y-2">
        {item.quotes.map((quote) => (
          <Quote key={quote}>{quote}</Quote>
        ))}
      </div>
      {item.change ? (
        <p className="mt-3 text-sm leading-relaxed text-gray-600 break-keep">
          <span className="font-semibold text-gray-800">{changeLabel}</span>
          {' — '}
          {item.change}
        </p>
      ) : null}
    </article>
  );
}

function FeedbackLine({ children }) {
  return (
    <p className="px-1 text-xs leading-relaxed text-gray-500 break-keep">“{children}”</p>
  );
}

const HowReviewsAreMade = () => {
  const { i18n } = useTranslation();
  const copy = howReviewsAreMadeCopy(i18n.language);

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans">
      <SEO
        title={copy.seoTitle}
        description={copy.seoDescription}
        keywords={copy.seoKeywords}
        url={HOW_REVIEWS_ARE_MADE_PATH}
      />
      <div className="page-scroll-end-pad mx-auto max-w-3xl px-4 pb-16 pt-8 max-md:pt-[max(2rem,env(safe-area-inset-top,0px))] sm:px-6">
        <div className="mb-6 flex items-center gap-2">
          <Link
            to="/blog"
            aria-label={copy.backAria}
            title={copy.backAria}
            className="inline-flex h-9 w-9 -ml-1 flex-shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
          >
            <ChevronLeft size={22} strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </div>

        <article data-testid="how-reviews-are-made-page">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 break-keep sm:text-3xl">
            {copy.title}
          </h1>
          <div className="mt-4 space-y-3">
            {copy.intro.map((paragraph) => (
              <p key={paragraph} className="text-sm leading-relaxed text-gray-700 break-keep sm:text-base">
                {paragraph}
              </p>
            ))}
          </div>

          <section className="mt-10">
            <h2 className="text-lg font-bold text-gray-900 break-keep">{copy.perspectivesTitle}</h2>
            <p className="mt-3 text-sm leading-relaxed text-gray-700 break-keep sm:text-base">
              {copy.perspectivesIntro}
            </p>
            <ul className="mt-4 space-y-3">
              {copy.perspectives.map((item) => (
                <li key={item.name} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
                  <p className="text-sm font-bold text-gray-900">{item.name}</p>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600 break-keep">{item.text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-10">
            <h2 className="text-lg font-bold text-gray-900 break-keep">{copy.processTitle}</h2>
            <ol className="mt-4 space-y-3">
              {copy.process.map((item, index) => (
                <li key={item.name} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
                  <p className="text-sm leading-relaxed text-gray-700 break-keep">
                    <span className="font-bold text-gray-900">
                      {index + 1}. {item.name}
                    </span>
                    {' — '}
                    {item.text}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-10">
            <h2 className="text-lg font-bold text-gray-900 break-keep">{copy.principlesTitle}</h2>
            <ul className="mt-4 space-y-3">
              {copy.principles.map((item) => (
                <li key={item.name} className="text-sm leading-relaxed text-gray-700 break-keep">
                  <span className="font-bold text-gray-900">{item.name}</span>
                  {' — '}
                  {item.text}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-10">
            <h2 className="text-lg font-bold text-gray-900 break-keep">{copy.caseDongTitle}</h2>
            <div className="mt-4 space-y-3">
              {copy.caseDong.map((item) => (
                <React.Fragment key={item.step}>
                  <CaseCard item={item} changeLabel={copy.changeLabel} />
                  {item.feedback ? <FeedbackLine>{item.feedback}</FeedbackLine> : null}
                </React.Fragment>
              ))}
            </div>
          </section>

          <section className="mt-10">
            <h2 className="text-lg font-bold text-gray-900 break-keep">{copy.caseGongTitle}</h2>
            <div className="mt-4 space-y-3">
              {copy.caseGong.map((item) => (
                <React.Fragment key={item.step}>
                  <CaseCard item={item} changeLabel={copy.changeLabel} />
                  {item.feedback ? <FeedbackLine>{item.feedback}</FeedbackLine> : null}
                </React.Fragment>
              ))}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-gray-700 break-keep">{copy.caseGongClose}</p>
          </section>

          <p
            className="mt-10 text-sm leading-relaxed text-gray-700 break-keep"
            data-testid="how-reviews-are-made-closing"
          >
            {copy.closing}
          </p>
        </article>
      </div>
    </div>
  );
};

export default HowReviewsAreMade;
