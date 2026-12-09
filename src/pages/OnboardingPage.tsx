import React, {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  FileSearch,
  ScanBarcode,
  Sparkles,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {formatMsg} from '../i18n/translations';
import {BrandLogo} from '../components/BrandLogo';
import {LanguageSelector} from '../components/LanguageSelector';
import {DietaryTag} from '../types';

const DIETARY_OPTIONS: DietaryTag[] = [
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Nut-Free',
  'Low-Sugar Focus',
  'High-Protein Focus',
];

export const OnboardingPage: React.FC = () => {
  const {preferences, updatePreferences, toggleDietaryPreference, t} = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [nameInput, setNameInput] = useState(preferences.displayName);
  const [heroFailed, setHeroFailed] = useState(false);

  const slides = [
    {
      step: '01',
      title: t.onboardingSlide1Title,
      description: t.onboardingSlide1Desc,
      icon: ScanBarcode,
    },
    {
      step: '02',
      title: t.onboardingSlide2Title,
      description: t.onboardingSlide2Desc,
      icon: FileSearch,
    },
    {
      step: '03',
      title: t.onboardingSlide3Title,
      description: t.onboardingSlide3Desc,
      icon: ArrowLeftRight,
    },
  ];

  const finishOnboarding = () => {
    updatePreferences({
      displayName: nameInput.trim() || 'Alex',
      onboardingComplete: true,
    });
    navigate('/home', {replace: true});
  };

  const currentSlide = slides[Math.min(step, slides.length - 1)];
  const SlideIcon = currentSlide.icon;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Top bar with 12-Language Switcher + Skip */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <BrandLogo />
          <div className="flex items-center gap-2.5">
            <LanguageSelector compact />
            <button
              type="button"
              onClick={finishOnboarding}
              className="min-h-[40px] rounded-xl px-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white whitespace-nowrap cursor-pointer"
            >
              {t.onboardingSkip}
            </button>
          </div>
        </header>

        {/* Main 2-column split */}
        <div className="my-8 grid items-stretch gap-8 lg:grid-cols-12">
          {/* Left Editorial Column */}
          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                {t.onboardingBadge}
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                {t.tagline}
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {t.onboardingIntro}
              </p>
            </div>

            <div className="fs-card overflow-hidden p-3">
              <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-900">
                {!heroFailed ? (
                  <img
                    src="/src/assets/images/foodscan_editorial_hero_1796825255898.jpg"
                    alt={t.appName}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-teal-900 p-6 text-center text-white">
                    <ScanBarcode className="h-12 w-12 text-teal-300" />
                    <p className="mt-3 font-display text-xl font-bold">{t.appName}</p>
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                {t.homeSubtitle}
              </p>
            </div>
          </div>

          {/* Right Interactive Onboarding Card */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div className="fs-card flex h-full flex-col justify-between p-6 sm:p-8">
              <div>
                {/* Stepper */}
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-5 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    {[0, 1, 2, 3].map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setStep(idx)}
                        aria-label={formatMsg(t.onboardingStepOf, {step: idx + 1})}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          step === idx
                            ? 'w-10 bg-teal-700 dark:bg-teal-500'
                            : idx < step
                              ? 'w-5 bg-emerald-500'
                              : 'w-5 bg-slate-200 dark:bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
                    {formatMsg(t.onboardingStepOf, {step: step + 1})}
                  </span>
                </div>

                {step < 3 ? (
                  <div className="mt-7">
                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                      <SlideIcon className="h-6 w-6" />
                    </div>
                    <h2 className="mt-5 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                      {currentSlide.title}
                    </h2>
                    <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
                      {currentSlide.description}
                    </p>
                  </div>
                ) : (
                  <div className="mt-6">
                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                      <Sparkles className="h-6 w-6" />
                    </div>
                    <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
                      {t.onboardingPersonalizeTitle}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {t.onboardingPersonalizeDesc}
                    </p>

                    <div className="mt-5">
                      <label
                        htmlFor="onboarding-name"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {t.onboardingNameLabel}
                      </label>
                      <input
                        id="onboarding-name"
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="Alex"
                        maxLength={24}
                        className="fs-input mt-1.5 min-h-[44px] w-full max-w-xs px-3.5 py-2 text-sm font-medium"
                      />
                    </div>

                    <div className="mt-5">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t.onboardingDietLabel}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {DIETARY_OPTIONS.map((tag) => {
                          const selected = preferences.dietaryPreferences.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleDietaryPreference(tag)}
                              className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                selected
                                  ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                              }`}
                            >
                              {selected ? `✓ ${t.dietaryTags[tag]}` : t.dietaryTags[tag]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Navigation Actions */}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
                {step > 0 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s - 1)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t.back}</span>
                  </button>
                ) : (
                  <div />
                )}

                {step < 3 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s + 1)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
                  >
                    <span>{t.next}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={finishOnboarding}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
                  >
                    <span>{t.onboardingGetStarted}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <footer className="text-center text-xs text-slate-500 dark:text-slate-400">
          {t.onboardingFooter}
        </footer>
      </div>
    </div>
  );
};
