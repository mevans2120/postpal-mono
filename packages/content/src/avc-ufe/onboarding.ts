import type { Onboarding } from '../schema';

export const onboarding: Onboarding = {
  welcome: {
    hero: 'Hi {firstName}. Your clinic set up PostPal for your procedure on {procedureDate}.',
    sub: "It has your clinic's instructions for each day of your recovery.",
    cta: 'Continue'
  },
  details: {
    eyebrow: 'YOUR DETAILS',
    hero: 'Is this right?',
    cta: "Yes, that's right",
    wrongCta: "No, something's wrong",
    wrongHero: 'Let your clinic know.',
    wrongBody: "Tell Advanced Vascular Centers what needs changing at your next call or visit. They'll update it.",
    wrongCta2: 'Continue'
  },
  how: {
    eyebrow: 'HOW IT WORKS',
    hero: 'Starting the day after your procedure:',
    points: [
      'Each morning, a few questions about your symptoms.',
      "A page with what's typical that day, your medicines, and what you can and can't do yet.",
      'Look up any symptom to see what your clinic says about it.'
    ],
    cta: 'Go to my Daybook'
  }
};
