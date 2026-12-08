import React, {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  ScanBarcode,
  Sparkles,
  FileSearch,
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
  const [mascotFailed, setMascotFailed] = useState(false);

  const slides = [
    {
      step: '01',
      title: t.onboardingSlide1Title,
      description: t.onboardingSlide1Desc,
      accent: 'bg-[#FFE600]',
      icon: ScanBarcode,
    },
    {
      step: '02',
      title: t.onboardingSlide2Title,
      description: t.onboardingSlide2Desc,
      accent: 'bg-[#38E59D]',
      icon: FileSearch,
    },
    {
      step: '03',
      title: t.onboardingSlide3Title,
      description: t.onboardingSlide3Desc,
      accent: 'bg-[#FF4D94]',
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
    <div className="min-h-screen bg-[#FAF7F0] text-[#141414] dark:bg-[#131217] dark:text-[#FAF7F0]">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Top bar with immediate 12-Language Switcher + Skip */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <BrandLogo />
          <div className="flex items-center gap-2.5">
            <LanguageSelector compact />
            <button
              type="button"
              onClick={finishOnboarding}
              className="min-h-[40px] px-3 text-sm font-bold text-[#141414]/75 underline decoration-2 underline-offset-4 hover:text-[#141414] dark:text-[#FAF7F0]/75 dark:hover:text-[#FAF7F0] whitespace-nowrap cursor-pointer"
            >
              {t.onboardingSkip}
            </button>
          </div>
        </header>

        {/* Main 2-column split */}
        <div className="my-8 grid items-stretch gap-8 lg:grid-cols-12">
          {/* Left Hero Column */}
          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            <div>
              <p className="text-sm font-bold text-[#8B5CF6] dark:text-[#C4B5FD]">
                {t.onboardingBadge}
              </p>
              <h1 className="mt-2 font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
                {t.tagline}
              </h1>
              <p className="mt-4 max-w-md text-base leading-relaxed text-[#141414]/80 dark:text-[#FAF7F0]/80">
                {t.onboardingIntro}
              </p>
            </div>

            <div className="pop-card overflow-hidden bg-white dark:bg-[#1D1B24] p-3">
              <div className="aspect-square w-full overflow-hidden rounded-[14px] border-2 border-[#141414] dark:border-[#3E3A4D] bg-[#FAF7F0]">
                {!mascotFailed ? (
                  <img
                    src="/src/assets/images/foodscan_hero_mascot_1795961758641.jpg"
                    alt={t.appName}
                    referrerPolicy="no-referrer"
                    onError={() => setMascotFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-[#FFE600] p-6 text-center text-[#141414]">
                    <ScanBarcode className="h-16 w-16" />
                    <p className="mt-3 font-display text-2xl font-extrabold">{t.appName}</p>
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-xs font-medium text-[#141414]/65 dark:text-[#FAF7F0]/65">
                {t.homeSubtitle}
              </p>
            </div>
          </div>

          {/* Right Interactive Onboarding Card */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div className="pop-card flex h-full flex-col justify-between bg-white dark:bg-[#1D1B24] p-6 sm:p-8">
              <div>
                {/* Interactive Stepper */}
                <div className="flex items-center justify-between gap-2 border-b-2 border-[#141414]/15 dark:border-white/10 pb-5">
                  <div className="flex items-center gap-2">
                    {[0, 1, 2, 3].map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setStep(idx)}
                        aria-label={formatMsg(t.onboardingStepOf, {step: idx + 1})}
                        className={`h-3.5 rounded-full border-2 border-[#141414] transition-all cursor-pointer ${
                          step === idx
                            ? 'w-10 bg-[#FFE600]'
                            : idx < step
                              ? 'w-5 bg-[#38E59D]'
                              : 'w-5 bg-[#FAF7F0] dark:bg-[#2B2738]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-mono-num text-xs font-bold text-[#141414]/70 dark:text-[#FAF7F0]/70">
                    {formatMsg(t.onboardingStepOf, {step: step + 1})}
                  </span>
                </div>

                {step < 3 ? (
                  <div className="mt-6">
                    <div
                      className={`inline-flex h-14 w-14 items-center justify-center rounded-[16px_8px_16px_10px] border-[2.5px] border-[#141414] shadow-[3px_3px_0px_#141414] text-[#141414] ${currentSlide.accent}`}
                    >
                      <SlideIcon className="h-7 w-7" />
                    </div>
                    <h2 className="mt-5 font-display text-2xl font-extrabold sm:text-3xl">
                      {currentSlide.title}
                    </h2>
                    <p className="mt-3 text-base leading-relaxed text-[#141414]/80 dark:text-[#FAF7F0]/80">
                      {currentSlide.description}
                    </p>
                  </div>
                ) : (
                  <div className="mt-6">
                    <div className="inline-flex h-14 w-14 items-center justify-center rounded-[16px_8px_16px_10px] border-[2.5px] border-[#141414] bg-[#8B5CF6] text-white shadow-[3px_3px_0px_#141414]">
                      <Sparkles className="h-7 w-7" />
                    </div>
                    <h2 className="mt-4 font-display text-2xl font-extrabold sm:text-3xl">
                      {t.onboardingPersonalizeTitle}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#141414]/75 dark:text-[#FAF7F0]/75">
                      {t.onboardingPersonalizeDesc}
                    </p>

                    <div className="mt-5">
                      <label
                        htmlFor="onboarding-name"
                        className="block text-xs font-bold text-[#141414]/75 dark:text-[#FAF7F0]/75"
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
                        className="pop-input mt-1.5 min-h-[44px] w-full max-w-xs bg-[#FAF7F0] dark:bg-[#272433] px-3.5 py-2 text-sm font-semibold text-[#141414] dark:text-[#FAF7F0]"
                      />
                    </div>

                    <div className="mt-5">
                      <p className="text-xs font-bold text-[#141414]/75 dark:text-[#FAF7F0]/75">
                        {t.onboardingDietLabel}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2.5">
                        {DIETARY_OPTIONS.map((tag) => {
                          const selected = preferences.dietaryPreferences.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleDietaryPreference(tag)}
                              className={`min-h-[44px] rounded-xl border-2 border-[#141414] dark:border-[#4A455C] px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                                selected
                                  ? 'bg-[#38E59D] text-[#141414] shadow-[3px_3px_0px_#141414]'
                                  : 'bg-[#FAF7F0] text-[#141414] hover:bg-[#FFE600]/40 dark:bg-[#272433] dark:text-[#FAF7F0]'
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
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#141414]/15 dark:border-white/10 pt-5">
                {step > 0 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s - 1)}
                    className="pop-btn inline-flex min-h-[48px] items-center gap-2 bg-[#FAF7F0] dark:bg-[#272433] px-5 py-2.5 text-sm font-bold text-[#141414] dark:text-[#FAF7F0] cursor-pointer"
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
                    className="pop-btn inline-flex min-h-[48px] items-center gap-2 bg-[#FFE600] px-6 py-2.5 text-sm font-extrabold text-[#141414] cursor-pointer"
                  >
                    <span>{t.next}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={finishOnboarding}
                    className="pop-btn inline-flex min-h-[48px] items-center gap-2 bg-[#FFE600] px-7 py-2.5 text-sm font-extrabold text-[#141414] cursor-pointer"
                  >
                    <span>{t.onboardingGetStarted}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <footer className="text-center text-xs font-medium text-[#141414]/60 dark:text-[#FAF7F0]/60">
          {t.onboardingFooter}
        </footer>
      </div>
    </div>
  );
};
