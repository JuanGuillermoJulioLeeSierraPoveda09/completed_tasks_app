import { useHabitsStore, type HabitDraft } from "../../habitsStore";
import { scheduleHabitReminder } from "../../notifications";
import { triggerSaveHaptics } from "./haptics";

export const saveHabitDraft = (draft: HabitDraft, dateKey: string, habitId: string | null) => {
    const { createHabit, updateHabit } = useHabitsStore.getState();
    let savedId: string;
    if (habitId) {
        updateHabit(habitId, draft, dateKey);
        savedId = habitId;
    } else {
        savedId = createHabit(draft, dateKey).id;
    }
    scheduleHabitReminder(savedId, draft);
    triggerSaveHaptics();
};