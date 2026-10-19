import type {
  MoodEntry,
  WellnessActivity,
  AnalysisHistoryEntry,
  Notification,
  UserProfile,
  BreathingPattern,
  MoodTrendPoint,
  ChartDataPoint,
} from '../types';

// ============================================================
// Mock User Profile
// ============================================================
export const mockUser: UserProfile = {
  id: 'user-001',
  displayName: 'Alex Johnson',
  avatarInitials: 'AJ',
  joinedDate: '2024-09-01',
  totalCheckIns: 47,
  streakDays: 7,
};

// ============================================================
// Mock Notifications
// ============================================================
export const mockNotifications: Notification[] = [
  {
    id: 'notif-1',
    type: 'reminder',
    title: 'Daily Check-in',
    message: 'Time for your daily mood check-in! How are you feeling today?',
    timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    read: false,
  },
  {
    id: 'notif-2',
    type: 'success',
    title: 'Streak Achieved!',
    message: "You've completed 7 days in a row. Keep up the great work!",
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    read: false,
  },
  {
    id: 'notif-3',
    type: 'info',
    title: 'New Wellness Tip',
    message: 'Try the 4-7-8 breathing technique to reduce stress before bed.',
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    read: true,
  },
];

// ============================================================
// Mock Mood Entries (last 30 days)
// ============================================================
const today = new Date();
const makeDate = (daysAgo: number) => {
  const d = new Date(today);
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
};
const makeTs = (daysAgo: number, hour = 10) => {
  const d = new Date(today);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const mockMoodEntries: MoodEntry[] = [
  { id: 'm-1',  date: makeDate(0),  timestamp: makeTs(0, 9),  mood: 'happy',    intensity: 4, notes: 'Had a productive morning session.',    tags: ['work', 'productive'], source: 'manual' },
  { id: 'm-2',  date: makeDate(1),  timestamp: makeTs(1, 10), mood: 'calm',     intensity: 3, notes: 'Feeling balanced today.',              tags: ['relaxed'],           source: 'text'   },
  { id: 'm-3',  date: makeDate(2),  timestamp: makeTs(2, 11), mood: 'anxious',  intensity: 3, notes: 'Exam prep stress.',                   tags: ['study', 'stress'],   source: 'face'   },
  { id: 'm-4',  date: makeDate(3),  timestamp: makeTs(3, 9),  mood: 'happy',    intensity: 5, notes: 'Great day with friends!',             tags: ['social'],            source: 'manual' },
  { id: 'm-5',  date: makeDate(4),  timestamp: makeTs(4, 14), mood: 'sad',      intensity: 2, notes: 'Feeling a bit low.',                  tags: ['tired'],             source: 'text'   },
  { id: 'm-6',  date: makeDate(5),  timestamp: makeTs(5, 8),  mood: 'neutral',  intensity: 3, notes: 'Normal day, nothing special.',        tags: [],                    source: 'manual' },
  { id: 'm-7',  date: makeDate(6),  timestamp: makeTs(6, 10), mood: 'excited',  intensity: 4, notes: 'Started a new project!',              tags: ['work'],              source: 'manual' },
  { id: 'm-8',  date: makeDate(7),  timestamp: makeTs(7, 9),  mood: 'calm',     intensity: 4, notes: 'Morning meditation helped a lot.',    tags: ['mindfulness'],       source: 'face'   },
  { id: 'm-9',  date: makeDate(8),  timestamp: makeTs(8, 11), mood: 'happy',    intensity: 4, notes: 'Good workout session.',               tags: ['exercise'],          source: 'manual' },
  { id: 'm-10', date: makeDate(9),  timestamp: makeTs(9, 10), mood: 'anxious',  intensity: 4, notes: 'Worried about upcoming deadlines.',   tags: ['stress', 'work'],    source: 'text'   },
  { id: 'm-11', date: makeDate(10), timestamp: makeTs(10, 9), mood: 'neutral',  intensity: 3, notes: 'Average day.',                        tags: [],                    source: 'manual' },
  { id: 'm-12', date: makeDate(11), timestamp: makeTs(11,14), mood: 'happy',    intensity: 5, notes: 'Celebrated a small win.',             tags: ['celebration'],       source: 'manual' },
  { id: 'm-13', date: makeDate(12), timestamp: makeTs(12, 9), mood: 'sad',      intensity: 3, notes: 'Missing family.',                     tags: ['social'],            source: 'text'   },
  { id: 'm-14', date: makeDate(13), timestamp: makeTs(13,10), mood: 'calm',     intensity: 3, notes: 'Quiet evening, journaled.',           tags: ['journaling'],        source: 'manual' },
  { id: 'm-15', date: makeDate(14), timestamp: makeTs(14, 8), mood: 'happy',    intensity: 4, notes: 'Woke up refreshed.',                  tags: ['sleep'],             source: 'face'   },
];

// ============================================================
// Mock Analysis History
// ============================================================
export const mockAnalysisHistory: AnalysisHistoryEntry[] = [
  { id: 'ah-1', type: 'face', timestamp: makeTs(0, 9),  dominantEmotion: 'happy',   confidence: 0.87, summary: 'Expression suggests happiness or contentment.' },
  { id: 'ah-2', type: 'text', timestamp: makeTs(1, 14), dominantEmotion: 'anxious', confidence: 0.73, summary: 'Text indicates feelings of stress and worry.' },
  { id: 'ah-3', type: 'face', timestamp: makeTs(2, 10), dominantEmotion: 'neutral',  confidence: 0.91, summary: 'Expression appears calm and neutral.' },
  { id: 'ah-4', type: 'text', timestamp: makeTs(3, 20), dominantEmotion: 'happy',   confidence: 0.82, summary: 'Positive sentiment detected in text.' },
  { id: 'ah-5', type: 'face', timestamp: makeTs(5, 9),  dominantEmotion: 'sad',     confidence: 0.68, summary: 'Expression may suggest low mood or tiredness.' },
];

// ============================================================
// Mood Trend Chart Data (last 14 days)
// ============================================================
export const mockMoodTrend: MoodTrendPoint[] = [
  { day: 'Day 1',  date: makeDate(13), mood: 3, emotion: 'calm'    },
  { day: 'Day 2',  date: makeDate(12), mood: 3, emotion: 'sad'     },
  { day: 'Day 3',  date: makeDate(11), mood: 5, emotion: 'happy'   },
  { day: 'Day 4',  date: makeDate(10), mood: 3, emotion: 'neutral' },
  { day: 'Day 5',  date: makeDate(9),  mood: 2, emotion: 'anxious' },
  { day: 'Day 6',  date: makeDate(8),  mood: 4, emotion: 'happy'   },
  { day: 'Day 7',  date: makeDate(7),  mood: 4, emotion: 'calm'    },
  { day: 'Day 8',  date: makeDate(6),  mood: 4, emotion: 'excited' },
  { day: 'Day 9',  date: makeDate(5),  mood: 3, emotion: 'neutral' },
  { day: 'Day 10', date: makeDate(4),  mood: 2, emotion: 'sad'     },
  { day: 'Day 11', date: makeDate(3),  mood: 5, emotion: 'happy'   },
  { day: 'Day 12', date: makeDate(2),  mood: 3, emotion: 'anxious' },
  { day: 'Day 13', date: makeDate(1),  mood: 3, emotion: 'calm'    },
  { day: 'Today',  date: makeDate(0),  mood: 4, emotion: 'happy'   },
];

// ============================================================
// Emotion Distribution (pie chart)
// ============================================================
export const mockEmotionDistribution: ChartDataPoint[] = [
  { label: 'Happy',   value: 35, color: '#fbbf24' },
  { label: 'Calm',    value: 22, color: '#2dd4bf' },
  { label: 'Neutral', value: 18, color: '#94a3b8' },
  { label: 'Anxious', value: 12, color: '#f97316' },
  { label: 'Sad',     value: 8,  color: '#60a5fa' },
  { label: 'Excited', value: 5,  color: '#a78bfa' },
];

// ============================================================
// Breathing Patterns
// ============================================================
export const breathingPatterns: BreathingPattern[] = [
  {
    name: 'Box Breathing',
    inhale: 4, hold: 4, exhale: 4, holdOut: 4,
    cycles: 4,
    description: 'Equal-ratio breathing to calm the nervous system. Used by Navy SEALs for stress management.',
  },
  {
    name: '4-7-8 Breathing',
    inhale: 4, hold: 7, exhale: 8,
    cycles: 4,
    description: 'A relaxing breath pattern that promotes calm and helps with sleep.',
  },
  {
    name: 'Diaphragmatic Breathing',
    inhale: 5, hold: 2, exhale: 6,
    cycles: 5,
    description: 'Deep belly breathing that activates the parasympathetic nervous system.',
  },
];

// ============================================================
// Wellness Activities
// ============================================================
export const mockWellnessActivities: WellnessActivity[] = [
  // Breathing
  {
    id: 'w-1', category: 'breathing',
    title: 'Box Breathing',
    description: 'A powerful stress-relief technique using equal counts for inhale, hold, exhale, and rest. Helps regulate the autonomic nervous system.',
    duration: '5 minutes', durationMinutes: 5,
    difficulty: 'easy', emoji: '🫁',
    tags: ['stress-relief', 'focus', 'calm'],
    steps: ['Sit comfortably with your back straight.', 'Inhale slowly for 4 counts.', 'Hold your breath for 4 counts.', 'Exhale slowly for 4 counts.', 'Hold empty for 4 counts.', 'Repeat 4–6 times.'],
    benefits: ['Reduces cortisol', 'Improves focus', 'Calms anxiety'],
  },
  {
    id: 'w-2', category: 'breathing',
    title: '4-7-8 Relaxation Breath',
    description: 'Developed by Dr. Andrew Weil, this pattern acts as a natural tranquilizer for the nervous system.',
    duration: '3 minutes', durationMinutes: 3,
    difficulty: 'easy', emoji: '💨',
    tags: ['sleep', 'relaxation', 'anxiety'],
    steps: ['Exhale completely through your mouth.', 'Inhale through your nose for 4 counts.', 'Hold for 7 counts.', 'Exhale through mouth for 8 counts.', 'Repeat 3–4 times.'],
    benefits: ['Aids sleep onset', 'Reduces anxiety', 'Lowers heart rate'],
  },
  // Mindfulness
  {
    id: 'w-3', category: 'mindfulness',
    title: 'Body Scan Meditation',
    description: 'Systematically bring awareness to each part of your body, releasing tension and cultivating present-moment awareness.',
    duration: '10 minutes', durationMinutes: 10,
    difficulty: 'easy', emoji: '🧘',
    tags: ['mindfulness', 'body-awareness', 'relaxation'],
    steps: ['Lie down or sit comfortably.', 'Close your eyes and take 3 deep breaths.', 'Focus attention on your feet.', 'Slowly move attention upward: legs, hips, abdomen, chest, arms, neck, head.', 'Notice sensations without judgment.', 'Rest in full-body awareness for a moment.'],
    benefits: ['Reduces physical tension', 'Improves body awareness', 'Promotes relaxation'],
  },
  {
    id: 'w-4', category: 'mindfulness',
    title: '5-4-3-2-1 Grounding',
    description: 'A sensory grounding technique to bring your attention to the present moment when feeling anxious or overwhelmed.',
    duration: '5 minutes', durationMinutes: 5,
    difficulty: 'easy', emoji: '🌿',
    tags: ['anxiety', 'grounding', 'present-moment'],
    steps: ['Notice 5 things you can see.', 'Notice 4 things you can touch.', 'Notice 3 things you can hear.', 'Notice 2 things you can smell.', 'Notice 1 thing you can taste.', 'Take a deep breath and return to the present.'],
    benefits: ['Interrupts anxiety spirals', 'Grounds in present', 'Easy to do anywhere'],
  },
  // Journaling
  {
    id: 'w-5', category: 'journaling',
    title: 'Gratitude Journal',
    description: 'Write three things you are grateful for today. Research shows gratitude journaling can significantly improve mood and outlook.',
    duration: '5 minutes', durationMinutes: 5,
    difficulty: 'easy', emoji: '📓',
    tags: ['gratitude', 'positivity', 'reflection'],
    steps: ['Open a notebook or journal app.', 'Write "Today I am grateful for..."', 'List 3 specific things, big or small.', 'For each, note why it matters to you.', 'Close with one hopeful thought for tomorrow.'],
    benefits: ['Boosts positive emotions', 'Improves sleep', 'Increases resilience'],
  },
  {
    id: 'w-6', category: 'journaling',
    title: 'Emotion Release Writing',
    description: 'Free-write about your feelings without judgment or editing. This expressive writing helps process difficult emotions.',
    duration: '10 minutes', durationMinutes: 10,
    difficulty: 'moderate', emoji: '✍️',
    tags: ['emotions', 'processing', 'catharsis'],
    steps: ['Set a 10-minute timer.', 'Write continuously — do not stop or edit.', 'Start with "Right now I am feeling..."', 'Let the words flow freely.', 'When done, you may tear up the paper or close the doc — this is for you only.'],
    benefits: ['Emotional processing', 'Reduces rumination', 'Increases self-awareness'],
  },
  // Sleep
  {
    id: 'w-7', category: 'sleep',
    title: 'Progressive Muscle Relaxation',
    description: 'Systematically tense and release muscle groups to promote deep physical relaxation before sleep.',
    duration: '15 minutes', durationMinutes: 15,
    difficulty: 'easy', emoji: '😴',
    tags: ['sleep', 'relaxation', 'stress-relief'],
    steps: ['Lie in bed in a comfortable position.', 'Start with your feet: tense for 5 seconds, release.', 'Move to your calves, thighs, abdomen, hands, arms, shoulders, and face.', 'Notice the contrast between tension and relaxation.', 'End with full-body relaxation.'],
    benefits: ['Improves sleep quality', 'Reduces physical tension', 'Calms the mind'],
  },
  {
    id: 'w-8', category: 'sleep',
    title: 'Digital Sunset Routine',
    description: 'Create a calming wind-down routine by reducing screen exposure 30–60 minutes before bed.',
    duration: '30 minutes', durationMinutes: 30,
    difficulty: 'moderate', emoji: '🌙',
    tags: ['sleep', 'routine', 'screen-time'],
    steps: ['Set an alarm 30 minutes before bedtime.', 'Put all screens on Do Not Disturb.', 'Dim room lighting.', 'Read a physical book or do light stretching.', 'Prepare tomorrow\'s to-do list to clear your mind.', 'Practice 5 minutes of slow breathing.'],
    benefits: ['Better sleep onset', 'Improved sleep quality', 'Reduced evening anxiety'],
  },
  // Physical Activity
  {
    id: 'w-9', category: 'activity',
    title: '10-Minute Walk',
    description: 'A short walk outside can significantly improve mood, energy levels, and cognitive function.',
    duration: '10 minutes', durationMinutes: 10,
    difficulty: 'easy', emoji: '🚶',
    tags: ['exercise', 'mood-boost', 'energy'],
    steps: ['Put on comfortable shoes.', 'Step outside or find a safe walking space.', 'Walk at a comfortable pace.', 'Notice your surroundings — trees, sky, sounds.', 'Take a few deep breaths of fresh air.'],
    benefits: ['Boosts endorphins', 'Improves mood', 'Clears mental fog'],
  },
  {
    id: 'w-10', category: 'activity',
    title: 'Desk Stretch Sequence',
    description: 'Release tension from sitting with these simple stretches you can do at your desk or workstation.',
    duration: '7 minutes', durationMinutes: 7,
    difficulty: 'easy', emoji: '🤸',
    tags: ['stretching', 'posture', 'energy'],
    steps: ['Neck rolls: 5 slow circles each direction.', 'Shoulder shrugs: 10 repetitions.', 'Chest opener: clasp hands behind back and lift.', 'Seated spinal twist: each side 30 seconds.', 'Wrist and forearm stretches.', 'Stand and do 10 calf raises.'],
    benefits: ['Reduces muscle tension', 'Improves posture', 'Boosts energy'],
  },
  // Social
  {
    id: 'w-11', category: 'social',
    title: 'Reach Out to Someone',
    description: 'Send a kind message, make a call, or spend time with someone you care about. Social connection is vital for wellbeing.',
    duration: '15 minutes', durationMinutes: 15,
    difficulty: 'easy', emoji: '💬',
    tags: ['connection', 'community', 'support'],
    steps: ['Think of one person you haven\'t spoken to recently.', 'Send a brief, genuine message or call.', 'Ask how they are doing — and truly listen.', 'Share something positive from your own day.', 'Make plans to connect again soon.'],
    benefits: ['Reduces loneliness', 'Boosts mood', 'Strengthens relationships'],
  },
  // Study / Work Stress
  {
    id: 'w-12', category: 'study',
    title: 'Pomodoro Focus Session',
    description: 'Work in focused 25-minute intervals with short breaks to maintain productivity without burnout.',
    duration: '25 minutes', durationMinutes: 25,
    difficulty: 'moderate', emoji: '🍅',
    tags: ['focus', 'productivity', 'study'],
    steps: ['Choose one specific task.', 'Set a timer for 25 minutes.', 'Work with full focus — no distractions.', 'When the timer rings, take a 5-minute break.', 'After 4 Pomodoros, take a 15–30 minute break.'],
    benefits: ['Improves focus', 'Reduces procrastination', 'Prevents burnout'],
  },
  {
    id: 'w-13', category: 'study',
    title: 'Mind Dump & Prioritize',
    description: 'Clear mental overwhelm by writing everything on your mind, then identifying your top three priorities.',
    duration: '10 minutes', durationMinutes: 10,
    difficulty: 'easy', emoji: '📋',
    tags: ['organization', 'stress-relief', 'clarity'],
    steps: ['Take a blank sheet of paper.', 'Write down every task and worry for 5 minutes — just dump it all out.', 'Review the list and mark the top 3 must-dos.', 'Schedule or delegate the rest.', 'Breathe — you now have clarity.'],
    benefits: ['Reduces overwhelm', 'Improves clarity', 'Lowers anxiety'],
  },
];

// ============================================================
// Daily Wellness Tips
// ============================================================
export const wellnessTips: string[] = [
  'Start your day with 5 minutes of intentional breathing before checking your phone.',
  'Stay hydrated — even mild dehydration can affect mood and concentration.',
  'Take a screen break every hour. Look at something 20 feet away for 20 seconds.',
  'Journaling for just 5 minutes a day can help process emotions and reduce stress.',
  'Connect with one person today — a message, a call, or a smile goes a long way.',
  'Notice three things you are grateful for right now.',
  'Move your body gently — even a 5-minute stretch can shift your mood.',
  'Set one small, achievable goal for today and celebrate when you accomplish it.',
  'Limit news consumption to once or twice a day to protect your mental energy.',
  'Practice self-compassion: speak to yourself the way you would a good friend.',
];

// ============================================================
// Self-care suggestions mapped by dominant emotion
// ============================================================
export const emotionSelfCareSuggestions: Record<string, string[]> = {
  happy: [
    'Channel your positive energy into something creative or helpful to others.',
    'Savor this feeling — notice what contributed to it.',
    'Share your joy with someone who might need a lift.',
  ],
  sad: [
    'It is okay to feel sad. Allow yourself to acknowledge the feeling without judgment.',
    'Reach out to a trusted friend or family member.',
    'Try gentle movement like a short walk or light stretching.',
    'If sadness persists, consider speaking with a counselor or therapist.',
  ],
  angry: [
    'Try box breathing to create space between the feeling and your response.',
    'Physical exercise can be a healthy outlet for intense emotions.',
    'Write down what you are feeling without censoring yourself.',
  ],
  anxious: [
    'Ground yourself with the 5-4-3-2-1 sensory technique.',
    'Challenge worried thoughts: what is the most likely outcome?',
    'Limit caffeine and practice slow, deep breathing.',
    'If anxiety feels overwhelming, speaking with a professional can help.',
  ],
  neutral: [
    'A neutral day is a good foundation — use it to rest and recharge.',
    'Try something small and enjoyable to add a moment of pleasure.',
    'Reflect briefly: what would make today feel a little more meaningful?',
  ],
  fearful: [
    'Identify what specifically feels threatening and reality-test it.',
    'Talk to someone you trust about what you are experiencing.',
    'Grounding techniques can help reduce fear responses.',
  ],
  surprised: [
    'Take a breath and give yourself time to process unexpected information.',
    'Reflect on whether this surprise brings opportunity or challenge.',
  ],
  disgusted: [
    'Notice if the feeling relates to something you can act on or set a boundary around.',
    'Take a break from the trigger and give yourself space.',
  ],
  excited: [
    'Enjoy this energy! Channel it into something meaningful.',
    'Share your excitement with others who will celebrate with you.',
    'Make sure to balance excitement with rest and grounding.',
  ],
  calm: [
    'This is a great state for reflection, planning, or creative work.',
    'Savour this calm — it is a resource you can return to.',
    'Consider a short meditation to deepen this state.',
  ],
};
