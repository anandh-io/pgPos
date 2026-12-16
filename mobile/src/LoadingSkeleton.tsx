import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type DimensionValue,
} from 'react-native';
import { styles as s, c, mealPhotoHeight } from './theme';

// A line reserves the text's full line box, while only painting the middle.
function Block({ width = '100%', height = 12, radius = 5 }: { width?: DimensionValue; height?: number; radius?: number }) {
  return <View style={{ backgroundColor: '#e4e8e2', width, height, borderRadius: radius }} />;
}
function Line({ width = '58%', height = 22 }: { width?: DimensionValue; height?: number }) {
  return (
    <View style={{ height, width, justifyContent: 'center' }}>
      <Block height={Math.round(height * 0.56)} />
    </View>
  );
}
// Measure wrapping with the same typography as the loaded label.
function WrappedLine({ sample }: { sample: string }) {
  return (
    <View
      style={{ overflow: 'hidden' }}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Text style={[s.muted, { opacity: 0 }]}>{sample}</Text>
      <View style={StyleSheet.absoluteFill}>
        <Line width="96%" />
        <Line width="44%" />
        <Line width="26%" />
      </View>
    </View>
  );
}
function Title() {
  return <Line height={25} width="50%" />;
}
function Action() {
  return <Block height={46} radius={24} />;
}
function Pair() {
  return (
    <View style={s.row}>
      <View style={s.fill}>
        <Action />
      </View>
      <View style={s.fill}>
        <Action />
      </View>
    </View>
  );
}
function Repeat({ n, children }: { n: number; children: ReactNode }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <Fragment key={i}>{children}</Fragment>
      ))}
    </>
  );
}
function Field({ multiline = false }: { multiline?: boolean }) {
  return (
    <View style={s.fieldGroup}>
      <Line width="36%" />
      <Block height={multiline ? 82 : s.input.minHeight} radius={s.input.borderRadius} />
    </View>
  );
}
function Double({ gap = 3 }: { gap?: number }) {
  return (
    <View style={{ gap }}>
      <Line width="61%" height={24} />
      <Line width="83%" />
    </View>
  );
}
function Amount({ height = 24 }: { height?: number }) {
  return (
    <View style={[s.spread, { minHeight: height }]}>
      <Line width="47%" height={24} />
      <Line width="22%" height={24} />
    </View>
  );
}
function LinkRow({ amount = false }: { amount?: boolean }) {
  return (
    <View style={[s.spread, { paddingVertical: 8, minHeight: 52 }]}>
      <View style={s.fill}>
        <Double />
      </View>
      {amount && <Block width="19%" height={18} />}
      <Block width={18} height={18} />
    </View>
  );
}
function Person({ inactive = false }: { inactive?: boolean }) {
  return (
    <View style={s.peopleRow}>
      <View style={[s.personPhoto, { backgroundColor: '#e4e8e2' }]} />
      <View style={{ flex: 1, gap: 6 }}>
        <Double gap={6} />
        {inactive && <Block width="80%" height={28} radius={10} />}
      </View>
      <Block width={18} height={18} />
    </View>
  );
}
function Phone() {
  return (
    <View style={s.phonePanel}>
      <Line width="49%" />
      <Line width="38%" height={24} />
    </View>
  );
}
function Month() {
  return (
    <View style={[s.card, s.monthControl]}>
      <Block width={46} height={46} radius={23} />
      <Line width="42%" height={25} />
      <Block width={46} height={46} radius={23} />
    </View>
  );
}
function Profile({ owner = false }: { owner?: boolean }) {
  const size = owner ? 68 : 64;
  return (
    <>
      <View style={s.card}>
        <View style={s.row}>
          <Block width={size} height={size} radius={owner ? 34 : 16} />
          <View style={s.fill}>
            <Double />
          </View>
        </View>
        {!owner && <Phone />}
        <Repeat n={4}>
          <View style={s.detailRow}>
            <Line width="34%" />
            <Line width="66%" height={24} />
          </View>
        </Repeat>
        {owner && (
          <>
            <View style={s.detailRow}>
              <WrappedLine sample="Phone number for sign-in and resident contact" />
              <Line height={24} />
            </View>
            <Action />
            <Action />
          </>
        )}
      </View>
      {owner && (
        <View style={s.card}>
          <Title />
          <Action />
        </View>
      )}
    </>
  );
}
function ResidentForm({ edit = false }: { edit?: boolean }) {
  return (
    <>
      <View style={s.residentSection}>
        <Title />
        <Line width="23%" />
        <Field />
        <Field />
        <Field multiline />
      </View>
      <View style={s.residentSection}>
        <Title />
        {edit && <Block height={100} width={100} radius={14} />}
        <View style={s.wrap}>
          <Block width={142} height={46} radius={24} />
          <Block width={119} height={46} radius={24} />
        </View>
      </View>
      <View style={s.residentSection}>
        <Title />
        <Field />
        <Field />
        <Action />
        <Repeat n={edit ? 4 : 5}>
          <Field />
        </Repeat>
      </View>
      <View style={s.residentSection}>
        <Title />
        <Repeat n={5}>
          <Field />
        </Repeat>
        <Field multiline />
      </View>
      <View style={[s.spread, { paddingVertical: 10 }]}>
        <Title />
        <Block width={44} height={44} radius={22} />
      </View>
      <Action />
    </>
  );
}
function NextMeal() {
  return (
    <View style={[s.card, s.nextMealCard]}>
      <View style={s.spread}>
        <Line width="37%" />
        <Block height={30} width="30%" radius={12} />
      </View>
      <View style={s.fieldGroup}>
        <Title />
        <Line height={24} />
      </View>
    </View>
  );
}
function RoomCells() {
  return (
    <View style={s.roomRow}>
      {[1, 1, 1.7, 1].map((flex, i) => (
        <View key={i} style={{ flex }}>
          <Line width="69%" />
        </View>
      ))}
      <Block width={18} height={18} />
    </View>
  );
}
function MealTime() {
  return (
    <View style={s.serviceTime}>
      <Block height={18} width={18} radius={9} />
      <Line width="35%" height={24} />
    </View>
  );
}
function Home({ resident = false }: { resident?: boolean }) {
  const { width, height } = useWindowDimensions();
  const photo = mealPhotoHeight(width, height);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <View style={{ paddingBottom: 20 }}>
          {[2, 1].map((i) => (
            <View
              key={i}
              style={[
                s.card,
                s.mealDeckCard,
                {
                  position: 'absolute',
                  left: i * 10,
                  right: i * 10,
                  bottom: 20 - i * 10,
                  height: 90,
                  transform: [{ rotate: i * 1.4 + 'deg' }],
                },
              ]}
            />
          ))}
          <View style={[s.card, s.mealDeckCard]}>
            <Block height={photo} radius={0} />
            <View style={[s.spread, { position: 'absolute', top: 16, left: 16, right: 16 }]}>
              <View style={{ width: 80, height: 34, borderRadius: 18, backgroundColor: c.white }} />
              {!resident && <View style={{ width: 88, height: 46, borderRadius: 24, backgroundColor: c.white }} />}
            </View>
            <View style={s.mealDeckBody}>
              <View style={s.spread}>
                <Title />
                <Block height={34} width={70} radius={16} />
              </View>
              <Line height={24} />
              <MealTime />
            </View>
          </View>
        </View>
        <View style={{ height: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 34 }}>
          <Block width={18} height={8} />
          <Block width={8} height={8} />
          <Block width={8} height={8} />
        </View>
      </View>
      {resident ? (
        <NextMeal />
      ) : (
        <View style={s.headcountSection}>
          <View style={[s.spread, { minHeight: 44 }]}>
            <Title />
            <Block width={80} height={22} />
          </View>
          <View style={s.headcountCard}>
            <View style={s.headcountBody}>
              <View style={s.fill}>
                <Double />
              </View>
              <View style={{ width: 80 }}>
                <Line width="100%" height={39} />
                <Line width="100%" />
              </View>
            </View>
            <View style={s.headcountFooter}>
              <Line width="48%" />
              <Line width="28%" />
            </View>
          </View>
        </View>
      )}
      <View style={s.card}>
        <Title />
        <Line width="96%" height={24} />
        {resident && <Action />}
      </View>
    </View>
  );
}

const shapes = {
  ownerHome: () => <Home />,
  residentHome: () => <Home resident />,
  business: () => (
    <View>
      <Line height={30} width="65%" />
      <Line height={22} width="40%" />
    </View>
  ),
  nextMeal: NextMeal,
  mealTime: () => (
    <View style={{ gap: s.mealDeckBody.gap }}>
      <Line height={24} />
      <MealTime />
    </View>
  ),
  headcount: () => <Block width={72} height={39} />,
  photo: () => <View style={[s.foodPhoto, { backgroundColor: '#e4e8e2' }]} />,
  avatar: () => <Block height={46} width={46} radius={23} />,
  secondaryText: () => <Line width="73%" />,
  count: () => <Line width={86} />,
  person: () => <Person />,
  inactivePerson: () => <Person inactive />,
  rent: () => (
    <View style={s.rentRow}>
      <LinkRow amount />
    </View>
  ),
  rentTotals: () => (
    <View style={[s.card, { backgroundColor: c.pale }]}>
      <Title />
      <WrappedLine sample="0 listed · 0 paid · 0 partly paid · 0 unpaid · 0 missing" />
      <View style={s.divider} />
      <Amount height={42} />
      <Amount height={42} />
    </View>
  ),
  payments: () => (
    <>
      <View style={s.card}>
        <Title />
        <Amount height={42} />
        <Amount height={42} />
        <View style={s.divider} />
        <Amount height={42} />
      </View>
      <View style={[s.card, s.paymentHistory]}>
        <View style={s.detailRow}>
          <Amount />
        </View>
        <Amount height={31} />
      </View>
    </>
  ),
  manageRent: () => (
    <>
      <Month />
      <View style={s.card}>
        <Amount height={25} />
        <Amount />
        <Amount />
        <Action />
      </View>
      <View style={s.residentSection}>
        <Title />
        <View style={s.paymentHistory}>
          <View style={s.detailRow}>
            <Amount height={46} />
          </View>
          <Amount height={31} />
        </View>
        <Action />
      </View>
      <View style={s.residentSection}>
        <View style={s.divider} />
        <Title />
        <Amount />
        <Amount />
        <Amount />
      </View>
    </>
  ),
  resident: ({ heading }: { heading?: ReactNode }) => (
    <>
      <View style={s.residentOverview}>
        <View style={[s.row, { gap: 14 }]}>
          <Block width={68} height={68} radius={14} />
          <View style={{ flex: 1, gap: 4 }}>
            <Title />
            <Line height={24} />
            <Line width="82%" />
          </View>
        </View>
        <Phone />
        <View style={s.spread}>
          <View style={s.fill}>
            <Double />
          </View>
          <Block width={46} height={46} radius={23} />
        </View>
        <Pair />
      </View>
      <View style={s.card}>
        {heading}
        <Block height={30} width={94} />
        <Amount />
        <Amount />
        <View style={s.divider} />
        <Amount />
        <Pair />
      </View>
      <Month />
    </>
  ),
  ownerProfile: () => <Profile owner />,
  myProfile: () => <Profile />,
  addResident: () => <ResidentForm />,
  editResident: () => <ResidentForm edit />,
  roomChoices: () => (
    <>
      <Field />
      <Field />
    </>
  ),
  room: RoomCells,
  property: () => (
    <>
      <View style={{ gap: 16 }}>
        <Repeat n={3}>
          <Field />
        </Repeat>
        <Action />
      </View>
      <Action />
    </>
  ),
  service: () => (
    <>
      <View style={{ gap: 16 }}>
        <Line width="82%" />
        <Repeat n={3}>
          <View style={{ gap: 5 }}>
            <Line width="25%" />
            <View style={s.row}>
              <View style={s.fill}>
                <Field />
              </View>
              <View style={s.fill}>
                <Field />
              </View>
            </View>
          </View>
        </Repeat>
        <Field multiline />
      </View>
      <Action />
    </>
  ),
  notices: () => (
    <View style={s.card}>
      <Repeat n={3}>
        <LinkRow />
      </Repeat>
    </View>
  ),
  foods: () => (
    <View style={s.card}>
      <Repeat n={3}>
        <View style={[s.row, { minHeight: 60 }]}>
          <Block width={56} height={56} radius={12} />
          <View style={s.fill}>
            <Line width="76%" />
          </View>
          <Block width={18} height={18} />
          <Block width={46} height={46} radius={23} />
        </View>
      </Repeat>
    </View>
  ),
  foodChoice: () => (
    <View style={[s.spread, { minHeight: 52 }]}>
      <Line />
      <Block width={18} height={18} />
    </View>
  ),
  menuHistory: () => (
    <View style={s.card}>
      <Repeat n={3}>
        <Double />
      </Repeat>
    </View>
  ),
  editMeal: () => (
    <View style={s.card}>
      <Line width="35%" />
      <Title />
      <View style={{ gap: 8 }}>
        <Line width="38%" />
        <Action />
      </View>
      <View style={s.row}>
        <Repeat n={3}>
          <View style={s.fill}>
            <Action />
          </View>
        </Repeat>
      </View>
      <Action />
    </View>
  ),
  weekly: () => (
    <View style={s.card}>
      <LinkRow amount />
    </View>
  ),
  myWeek: () => (
    <View style={s.card}>
      <View style={s.spread}>
        <View style={s.fill}>
          <Title />
          <Line width="40%" />
        </View>
        <Block height={19} width={19} />
      </View>
      <View>
        <Repeat n={3}>
          <View style={s.weeklyMealRow}>
            <Block width={56} height={56} radius={12} />
            <View style={s.fill}>
              <Double gap={2} />
            </View>
          </View>
        </Repeat>
      </View>
    </View>
  ),
  mealDay: () => (
    <View style={[s.card, s.menuDayCard]}>
      <View style={[s.mealDayImage, { backgroundColor: '#e4e8e2' }]} />
      <View style={s.menuDayBody}>
        <Amount height={25} />
        <Line height={24} />
        <Line width="38%" />
      </View>
    </View>
  ),
  requests: () => (
    <View style={{ gap: 14 }}>
      <Line width="41%" height={24} />
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ gap: 4 }}>
          {i > 0 && <View style={[s.divider, { marginBottom: 9 }]} />}
          <Title />
          <Line width="75%" />
        </View>
      ))}
    </View>
  ),
  mealItems: () => (
    <View style={s.fieldGroup}>
      <Line width="32%" />
      <Line height={24} width="74%" />
    </View>
  ),
  absence: () => (
    <>
      <NextMeal />
      <View style={s.wrap}>
        <Block height={46} width={78} radius={23} />
        <Block height={46} width={107} radius={23} />
        <Block height={46} width={122} radius={23} />
      </View>
      <Title />
      <Repeat n={3}>
        <View style={[s.card, { gap: 12 }]}>
          <View style={s.spread}>
            <Title />
            <Block height={30} width="31%" radius={12} />
          </View>
          <View style={s.fieldGroup}>
            <Line />
            <Line height={24} />
          </View>
          <View style={s.detailRow}>
            <Line />
            <Line height={24} />
            <Line height={24} />
          </View>
          <Action />
        </View>
      </Repeat>
    </>
  ),
  receipt: () => (
    <View style={{ backgroundColor: '#fff', padding: 24, gap: 16 }}>
      <Block width={128} height={34} />
      <View style={s.spread}>
        <View style={s.fill}>
          <Title />
          <Double />
        </View>
        <View style={s.fill}>
          <Double />
          <Line />
        </View>
      </View>
      <Line width="94%" />
      <Line width="80%" />
      <Repeat n={2}>
        <Title />
        <View style={{ gap: 9 }}>
          <Repeat n={3}>
            <Amount />
          </Repeat>
          <View style={s.divider} />
          <Amount height={30} />
        </View>
      </Repeat>
    </View>
  ),
};
export type SkeletonKind = keyof typeof shapes;
const gaps: Partial<Record<SkeletonKind, number>> = {
  person: 9,
  inactivePerson: 9,
  rent: 0,
  weekly: 10,
  room: 14,
  roomChoices: 14,
  foodChoice: 0,
};

export function LoadingSkeleton({ kind = 'count', count = 1, heading }: { kind?: SkeletonKind; count?: number; heading?: ReactNode }) {
  const Shape = shapes[kind];
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let alive = true;
    let motionChanged = false;
    let animation: Animated.CompositeAnimation | undefined;
    function motion(reduced: boolean) {
      if (!alive) return;
      animation?.stop();
      opacity.setValue(1);
      if (reduced) return;
      const fade = (toValue: number) =>
        Animated.timing(opacity, {
          toValue,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
          isInteraction: false,
        });
      animation = Animated.loop(Animated.sequence([fade(0.58), fade(1)]));
      animation.start();
    }
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) => {
      motionChanged = true;
      motion(reduced);
    });
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!motionChanged) motion(reduced);
      })
      .catch(() => {});
    return () => {
      alive = false;
      animation?.stop();
      sub.remove();
    };
  }, [opacity]);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      accessibilityState={{ busy: true }}
      pointerEvents="none"
    >
      <Animated.View style={{ gap: gaps[kind] ?? s.content.gap, opacity }}>
        <Repeat n={count}>
          <Shape heading={heading} />
        </Repeat>
      </Animated.View>
    </View>
  );
}
export function ReceiptLoading() {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#fff', overflow: 'hidden' }]}>
      <LoadingSkeleton kind="receipt" />
    </View>
  );
}
