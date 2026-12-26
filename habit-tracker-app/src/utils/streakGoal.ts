const GOALS = [7, 14, 21, 30];
const STEP_AFTER_LAST =30;

export const getStreakGoal = (streak: number) => {
    const index = GOALS.findIndex((goal) => goal >= streak);
    const goal = index === -1 ? Math.ceil(streak / STEP_AFTER_LAST) * STEP_AFTER_LAST : GOALS[index];
    const start = index === -1 ? goal - STEP_AFTER_LAST : index === 0 ? 0 : GOALS[index - 1];
    return { goal, progress: (streak - start) / (goal - start) };
};