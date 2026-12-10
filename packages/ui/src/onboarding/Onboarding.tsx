import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { Onboarding as OnboardingCopy, ProcedureContent } from '@postpal/content';
import { AccessibilityInfo, ScrollView, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Button } from '../primitives/Button';
import { ProgressDots } from '../primitives/ProgressDots';
import { renderCopy } from '../primitives/renderCopy';
import type { CopyClasses } from '../primitives/renderCopy';
import { typography } from '../primitives/typography';
import { settleEntering } from '../primitives/useSettle';
import { fillTemplate, procedureDateFacts } from '../derive';
import { ONBOARD_STEPS, useDaybook } from '../store';

export interface Patient {
  firstName: string;
  /** Calendar date of the procedure, YYYY-MM-DD (local). */
  procedureDate: string;
}

export interface OnboardingProps {
  /** Must carry content.onboarding (the shell guarantees it). */
  content: ProcedureContent;
  patient: Patient;
  today: Date;
}

// Copy rule: no clay-italic emotional emphasis, so an <em> in onboarding copy
// renders as plain ink rather than typography.heroEm.
const serifCopy: CopyClasses = { em: 'font-serif text-ink', b: 'font-serif-semibold' };
const sansCopy: CopyClasses = { em: 'font-sans text-mut', b: 'font-sans-bold' };

const heroClass = `${typography.hero} mt-[14px]`;

function Hero({ copy }: { copy: string }) {
  return (
    <Text accessibilityRole="header" className={heroClass}>
      {renderCopy(copy, serifCopy)}
    </Text>
  );
}

/** The hero copy for a step (still templated and marked up). */
function heroFor(ob: OnboardingCopy, step: number, flagged: boolean): string {
  if (step === 0) return ob.welcome.hero;
  if (step === 1) return flagged ? ob.details.wrongHero : ob.details.hero;
  return ob.how.hero;
}

/** Copy markup is only <em>/<b> (CopyString), so stripping those gives plain text. */
const plainText = (copy: string) => copy.replace(/<\/?(em|b)>/g, '');

function FactRow({ k, last, children }: { k: string; last?: boolean; children: ReactNode }) {
  return (
    <View className={`flex-row items-baseline gap-2 py-[15px] ${last ? '' : 'border-b border-line'}`}>
      <Text className={`${typography.factK} w-[104px] shrink-0`}>{k}</Text>
      <Text className="flex-1 font-serif text-[15px] leading-[22px] text-ink">{children}</Text>
    </View>
  );
}

/**
 * The pre-procedure onboarding (design: onboarding-concept-1b-plain.html):
 * welcome → details check → how it works, then a hand-off to the day-1
 * check-in. The step body scrolls (large Dynamic Type); the progress dots and
 * the step's actions are pinned at the foot, like the design's .cta block.
 */
export function Onboarding({ content, patient, today }: OnboardingProps) {
  const step = useDaybook((s) => s.onboardStep);
  const flagged = useDaybook((s) => s.detailsFlagged);
  const next = useDaybook((s) => s.nextOnboardStep);
  const flagDetails = useDaybook((s) => s.flagDetails);
  const finish = useDaybook((s) => s.finishOnboarding);
  const reduceMotion = useReducedMotion();

  const ob = content.onboarding;
  const { longDate, countdown } = procedureDateFacts(patient.procedureDate, today);
  const fill = (s: string) => fillTemplate(s, { firstName: patient.firstName, procedureDate: longDate });
  const hero = ob ? fill(heroFor(ob, step, flagged)) : '';

  // Tell screen readers the screen changed: announce the new hero on each step
  // (or flagged-state) change, but not on first mount, where focus already
  // lands on the content. Comparing against the last-seen key (rather than a
  // "mounted" boolean) keeps StrictMode's double-invoked mount effect quiet:
  // the key hasn't changed, so it doesn't announce.
  const screenKey = `${step}:${flagged}`;
  const prevKey = useRef(screenKey);
  useEffect(() => {
    if (prevKey.current === screenKey) return;
    prevKey.current = screenKey;
    AccessibilityInfo.announceForAccessibility(plainText(hero));
    // Only step/flagged changes should announce; hero is derived from them.
  }, [screenKey]);

  if (!ob) throw new Error('Onboarding rendered for content without an onboarding block');
  const { meta } = content;

  let eyebrow: string;
  let body: ReactNode;
  let actions: ReactNode;

  if (step === 0) {
    eyebrow = meta.clinic.toUpperCase();
    body = (
      <>
        <Hero copy={hero} />
        <Text className="font-sans text-[13.5px] leading-[22px] text-mut mt-4">
          {renderCopy(fill(ob.welcome.sub), sansCopy)}
        </Text>
      </>
    );
    actions = <Button variant="primary" label={ob.welcome.cta} onPress={next} />;
  } else if (step === 1 && flagged) {
    eyebrow = ob.details.eyebrow;
    body = (
      <>
        <Hero copy={hero} />
        <Text className={`${typography.body} text-ink mt-4`}>
          {renderCopy(fill(ob.details.wrongBody), serifCopy)}
        </Text>
      </>
    );
    actions = <Button variant="primary" label={ob.details.wrongCta2} onPress={next} />;
  } else if (step === 1) {
    eyebrow = ob.details.eyebrow;
    body = (
      <>
        <Hero copy={hero} />
        <View className="bg-card border border-line rounded-[18px] px-4 py-0.5 mt-[22px] shadow-[0_2px_8px_rgba(43,33,24,.05)]">
          <FactRow k="PROCEDURE">{meta.procedure}</FactRow>
          <FactRow k="DATE">
            {longDate}
            {countdown ? (
              <>
                {' · '}
                <Text className="font-sans-bold text-[11.5px] text-clay-deep">{countdown}</Text>
              </>
            ) : null}
          </FactRow>
          <FactRow k="CLINIC" last>
            {meta.clinic}
          </FactRow>
        </View>
      </>
    );
    actions = (
      <>
        <Button variant="primary" label={ob.details.cta} onPress={next} />
        <Button variant="ghost" label={ob.details.wrongCta} onPress={flagDetails} />
      </>
    );
  } else {
    eyebrow = ob.how.eyebrow;
    body = (
      <>
        <Hero copy={hero} />
        {ob.how.points.map((point, i) => (
          <View key={i} accessible className="flex-row gap-3.5 mt-5">
            <Text className="font-serif-italic text-[23px] leading-[25px] text-clay w-5">{i + 1}</Text>
            <Text className="flex-1 font-serif text-[15px] leading-[22px] text-ink">
              {renderCopy(fill(point), serifCopy)}
            </Text>
          </View>
        ))}
      </>
    );
    actions = <Button variant="pine" label={ob.how.cta} onPress={finish} />;
  }

  return (
    <View className="flex-1">
      {/* keyed by step (and flagged) so each screen starts scrolled to the top
          and the settle entrance replays */}
      <ScrollView key={`${step}:${flagged}`} className="flex-1" contentContainerClassName="px-6 pt-[66px] pb-6">
        <Animated.View entering={settleEntering(true, reduceMotion)}>
          <Text className={typography.eyebrow}>{eyebrow}</Text>
          {body}
        </Animated.View>
      </ScrollView>
      <View className="px-6 pb-4 gap-2.5">
        <ProgressDots count={ONBOARD_STEPS} current={step} />
        {actions}
      </View>
    </View>
  );
}
