export type WavelengthCategory = 'all' | 'gameplay' | 'community' | 'lore';

export interface WavelengthPrompt {
  id: string;
  left: string;
  right: string;
  category: Exclude<WavelengthCategory, 'all'>;
}

export const WAVELENGTH_PROMPTS: WavelengthPrompt[] = [
  { id: 'late-scaling', left: 'Useless Late Game', right: '1v9 Late Scaling', category: 'gameplay' },
  { id: 'skill-floor', left: 'Braindead Easy', right: 'Mechanical Nightmare', category: 'gameplay' },
  { id: 'toxicity', left: 'Wholesome Mains', right: 'Most Toxic Mains', category: 'community' },
  { id: 'mobility', left: 'Zero Mobility', right: '200 Years Dashes', category: 'gameplay' },
  { id: 'skins-love', left: 'Forgotten by Riot', right: 'Infinite Skins Cash Cow', category: 'community' },
  { id: 'lvl1', left: 'Weakest Level 1', right: 'Strongest Level 1', category: 'gameplay' },
  { id: 'pro-jail', left: 'SoloQ Stomper', right: 'Pro-Play Jail', category: 'gameplay' },
  { id: 'early-gank', left: 'Powerfarms Till 6', right: 'Level 2 Gank Menace', category: 'gameplay' },
  { id: 'splitpush', left: '5v5 Teamfight Bot', right: 'Never Leaves Side Lane', category: 'gameplay' },
  { id: 'squishy', left: 'Dies to a Breeze', right: 'Unkillable Raid Boss', category: 'gameplay' },
  { id: 'fun-vs', left: 'Fun to Play Against', right: 'Instant Dodge Material', category: 'community' },
  { id: 'ban-worthy', left: 'Never Banned', right: 'Permabanned in SoloQ', category: 'community' },
  { id: 'cc-chain', left: 'Zero Crowd Control', right: 'You Cannot Move for 6s', category: 'gameplay' },
  { id: 'range', left: 'In Your Face Melee', right: 'Hits You From Another Lane', category: 'gameplay' },
  { id: 'burst', left: 'Wet Noodle Damage', right: 'Deletes You in 0.2s', category: 'gameplay' },
  { id: 'support-carry', left: 'Pure Utility Enabler', right: 'Secretly the Real Carry', category: 'gameplay' },
  { id: 'lore-power', left: 'Just Some Guy With a Sword', right: 'Literal Cosmic God', category: 'lore' },
  { id: 'morality', left: 'Pure Hero of Light', right: 'Irredeemable Villain', category: 'lore' },
  { id: 'edgy', left: 'Wholesome & Cheerful', right: 'Maximum Edge Lord', category: 'lore' },
  { id: 'tragedy', left: 'Living Their Best Life', right: 'Traumatic Backstory', category: 'lore' },
  { id: 'fashion', left: 'Boring Default Look', right: 'Iconic Drip', category: 'community' },
  { id: 'cute-scary', left: 'Adorable Mascot', right: 'Pure Nightmare Fuel', category: 'lore' },
  { id: 'age-feel', left: 'Feels Like 2009 League', right: 'Peak Modern Kit Design', category: 'community' },
  { id: 'pentakill', left: 'Never Gets Pentakills', right: 'Pentakill Machine', category: 'gameplay' },
  { id: 'tilt-factor', left: 'Calming Teammate', right: 'Guarantees 0/10 Power Spike', category: 'community' },
  { id: 'aram', left: 'Trash in ARAM', right: 'ARAM Exodia', category: 'gameplay' },
  { id: 'baron-steal', left: 'Zero Objective Steal', right: 'Always Steals Baron', category: 'gameplay' },
  { id: 'mana-hungry', left: 'Never Runs Out of Resource', right: 'OOM After 2 Spells', category: 'gameplay' },
  { id: 'tower-dive', left: 'Never Tower Dives', right: 'Lives Under Enemy Tower', category: 'gameplay' },
  { id: 'skillshots', left: 'Point-and-Click Everything', right: 'Every Ability Is a Skillshot', category: 'gameplay' },
  { id: 'roam', left: 'Glued to Lane', right: 'Lives in Bot/Mid Bushes', category: 'gameplay' },
  { id: 'autofill', left: 'Autofill Safe Pick', right: 'OTP Only — Do Not First Time', category: 'community' },
  { id: 'rework', left: 'Kit Never Needed Changes', right: 'Reworked Five Times', category: 'community' },
  { id: 'voice', left: 'Annoying Voice Lines', right: 'Iconic Voice Acting', category: 'community' },
  { id: 'snowball', left: 'Useful Even When 0/5', right: 'Useless If Behind', category: 'gameplay' },
  { id: 'waveclear', left: 'Struggles to Clear Cannon', right: 'One-Shots Entire Wave', category: 'gameplay' },
  { id: 'duelist', left: 'Loses Every 1v1', right: 'Unbeatable Sideline Duelist', category: 'gameplay' },
  { id: 'sustain', left: 'Zero Healing', right: 'Full HP Off One Wave', category: 'gameplay' },
  { id: 'poke', left: 'All-In Only', right: 'Endless Poke Hell', category: 'gameplay' },
  { id: 'arcane', left: 'Who Even Is This in Lore?', right: 'Main Character Energy', category: 'lore' },
  { id: 'cs-ease', left: 'Impossible to Last-Hit With', right: 'Free 10 CS/Min', category: 'gameplay' },
  { id: 'ult-impact', left: 'Forgettable Ultimate', right: 'Game-Winning R Button', category: 'gameplay' },
  { id: 'stealth', left: 'Always Visible', right: 'Jumpscare From Stealth', category: 'gameplay' },
  { id: 'kiting', left: 'Stands Completely Still', right: 'Spacegliding 5.0 Attack Speed', category: 'gameplay' },
  { id: 'build-flex', left: 'Locked Into One Build', right: 'Builds Literally Any Item', category: 'gameplay' },
  { id: 'comeback', left: 'Win by 15 or Lose', right: 'Always Wins at 40 Minutes', category: 'gameplay' },
  { id: 'meme-status', left: 'Forgotten Pick', right: 'Peak League Meme Legend', category: 'community' },
  { id: 'flex-pick', left: 'One Role Only', right: 'Played in All 5 Roles', category: 'gameplay' },
];
