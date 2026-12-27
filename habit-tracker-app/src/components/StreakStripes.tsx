import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
    cancelAnimation,
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/useTheme';

const PERIOD = 24;
const STRIPE = PERIOD / 2;
const DURATION = 800;

const StreakStripes = React.memo<{ height: number }>(({ height }) => {
    const { colors } = useTheme();
    const { width } = useWindowDimensions();
    const offset = useSharedValue(0);

    useEffect(() => {
        offset.value = withRepeat(
            withTiming(PERIOD, {duration: DURATION, easing: Easing.linear }),
            -1,
            false
        );
        return () => cancelAnimation(offset);
    }, [offset]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: offset.value }],
    }));

    const stripWidth = width + PERIOD;
    const stripes = useMemo(() => {
        const count = Math.ceil((stripWidth + height) / PERIOD);
        return Array.from({ length: count }, (_, i) =>
            `M${i * PERIOD} 0h${STRIPE}l${-height} ${height}h${-STRIPE}z`
        ).join('');
    }, [stripWidth, height]);

    return (
        <Animated.View style={[styles.strip, animatedStyle]}>
            <Svg width={stripWidth} height={height}>
                <Path d={stripes} fill={colors.flameStart} />
            </Svg>
        </Animated.View>
    )
});

const styles = StyleSheet.create({
    strip: {
        position: 'absolute',
        top: 0,
        left: -PERIOD,
    },
});

export default StreakStripes;