import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACHIEVEMENTS_CATALOG,
  CAPSULE_DOJO_COSTS,
  CAPSULE_DOJO_ODDS,
  DAILY_LOGIN_REWARDS,
  EVENT_MILESTONES,
  MISSIONS_CATALOG,
  SEASON_TIERS,
} from '../config/catalog';
import {
  ActiveRunBoosts,
  ChestReward,
  GachaDrawResult,
  LeaderboardEntry,
  LoginRewardResult,
  PlayerProfile,
  PurchaseEvent,
  RunTelemetry,
  SocialBundle,
  getTodayUtcKey,
} from '../types/game';

declare global {
  interface Window {
    __ANIME_RUSH_BACK__?: () => void;
    __ANIME_RUSH_BRIDGE_EVENT__?: (eventType: string, payload: unknown) => void;
    AndroidBridge?: {
      exitApp: () => void;
      onGameReady?: () => void;
      requestSyncAll?: () => void;
      updateDisplayName?: (newName: string) => void;
      equipLoadout?: (heroId: string, companionId: string) => void;
      equipCar?: (carId: string) => void;
      claimFreeChest?: () => void;
      recordRunResult?: (
        score: number,
        distance: number,
        coinsEarned: number,
        sakuraTokensEarned: number,
        jumps: number,
        slides: number,
        consumedMagnet: boolean,
        consumedShield: boolean,
        consumedMultiplier: boolean,
        consumedHeadStart: boolean,
        nearMisses: number,
        shibaActivations: number,
        carDistance: number,
        trainJumps: number,
        rushLettersMaskEarned: number,
      ) => void;
      purchaseShopItem?: (
        itemType: string,
        itemId: string,
        currency: string,
        cost: number,
      ) => void;
      activateMultiplierBoost?: () => void;
      claimMission?: (missionId: string) => void;
      claimSeasonTier?: (tier: number) => void;
      claimEventMilestone?: (milestoneId: string) => void;
      claimAchievement?: (achievementId: string) => void;
      claimDailyLogin?: () => void;
      claimRushWordBonus?: () => void;
      drawDojoCapsule?: (currencyMode: string) => void;
      fetchLeaderboard?: () => void;
      searchPlayers?: (query: string) => void;
      sendFriendRequest?: (
        targetUid: string,
        targetDisplayName: string,
        targetLevel: number,
        targetBestScore: number,
        targetHeroId: string,
        targetCompanionId: string,
      ) => void;
      acceptFriendRequest?: (
        requestId: string,
        fromUid: string,
        fromDisplayName: string,
        fromLevel: number,
      ) => void;
      declineFriendRequest?: (requestId: string) => void;
      removeFriend?: (friendUid: string) => void;
      sendFriendGift?: (friendUid: string) => void;
      claimInboxMessage?: (messageId: string) => void;
      claimAllInbox?: () => void;
      purchaseUpgrade?: (upgradeId: string, cost: number) => void;
      spendGemsForRevive?: (cost: number) => void;
      triggerHaptic?: (kind: 'light' | 'medium' | 'heavy') => void;
      signOut?: () => void;
    };
  }
}

const DEFAULT_FALLBACK_PROFILE: PlayerProfile = {
  uid: 'local-preview',
  displayName: 'RyuPlayer',
  photoUrl: '',
  level: 1,
  xp: 0,
  xpToNextLevel: 1000,
  coins: 500,
  gems: 25,
  bestScore: 0,
  totalDistance: 0,
  totalRuns: 0,
  totalCoinsCollected: 0,
  activeMultiplier: 1,
  multiplierExpiresAt: 0,
  equippedHeroId: 'ryu',
  equippedCompanionId: 'shiba_classic',
  equippedCarId: 'yellow_cab_gt',
  unlockedHeroIds: ['ryu'],
  unlockedCompanionIds: ['shiba_classic'],
  unlockedCarIds: ['yellow_cab_gt'],
  upgradeMagnetLevel: 1,
  upgradeCarLevel: 1,
  upgradeShieldLevel: 1,
  upgradeScoreLevel: 1,
  collectionIds: ['card_tokyo_rails'],
  inventoryMagnets: 1,
  inventoryShields: 1,
  inventoryMultipliers: 0,
  inventoryHeadStarts: 0,
  nextFreeChestAt: 0,
  seasonLevel: 1,
  seasonXp: 0,
  claimedSeasonTiers: [],
  eventSakuraTokens: 0,
  claimedEventMilestones: [],
  claimedAchievementIds: [],
  dailyMissionCoins: 0,
  dailyMissionCoinsClaimed: false,
  dailyMissionRuns: 0,
  dailyMissionRunsClaimed: false,
  dailyNearMisses: 0,
  dailyNearMissesClaimed: false,
  dailyShibaUses: 0,
  dailyShibaUsesClaimed: false,
  dailyMissionResetKey: '',
  weeklyMissionDistance: 0,
  weeklyMissionDistanceClaimed: false,
  weeklyMissionJumps: 0,
  weeklyMissionJumpsClaimed: false,
  weeklyCarDistance: 0,
  weeklyCarDistanceClaimed: false,
  weeklyTrainJumps: 0,
  weeklyTrainJumpsClaimed: false,
  weeklyMissionResetKey: '',
  totalJumps: 0,
  totalSlides: 0,
  rushLettersMask: 0,
  rushResetKey: '',
  rushWordsCompleted: 0,
  loginStreakDay: 0,
  loginLastClaimKey: '',
  gachaDraws: 0,
};

const EMPTY_SOCIAL: SocialBundle = {
  friends: [],
  friendRequests: [],
  inbox: [],
  leaderboard: [],
};

function addProfileXp(profile: PlayerProfile, amount: number): Pick<PlayerProfile, 'xp' | 'level' | 'xpToNextLevel'> {
  let level = profile.level;
  let xp = profile.xp + amount;
  let xpToNextLevel = profile.xpToNextLevel;
  while (xp >= xpToNextLevel) {
    xp -= xpToNextLevel;
    level += 1;
    xpToNextLevel = 1000 + (level - 1) * 400;
  }
  return { xp, level, xpToNextLevel };
}

function addSeasonXp(profile: PlayerProfile, amount: number): Pick<PlayerProfile, 'seasonLevel' | 'seasonXp'> {
  let seasonLevel = profile.seasonLevel;
  let seasonXp = profile.seasonXp + amount;
  while (seasonXp >= 100 && seasonLevel < SEASON_TIERS.length) {
    seasonXp -= 100;
    seasonLevel += 1;
  }
  return { seasonLevel, seasonXp: seasonLevel >= SEASON_TIERS.length ? Math.min(seasonXp, 100) : seasonXp };
}

function getLocalWeeklyResetKey(date: Date): string {
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const daysSinceYearStart = Math.floor((date.getTime() - yearStart.getTime()) / 86_400_000);
  const week = Math.floor((daysSinceYearStart + yearStart.getUTCDay()) / 7) + 1;
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export interface GameProfileActions {
  syncAll: () => void;
  updateDisplayName: (name: string) => void;
  equipLoadout: (heroId: string, companionId: string) => void;
  equipCar: (carId: string) => void;
  claimFreeChest: () => void;
  recordRunResult: (telemetry: RunTelemetry) => void;
  purchaseShopItem: (
    itemType: 'hero' | 'companion' | 'car' | 'consumable' | 'chest',
    itemId: string,
    currency: 'coins' | 'gems',
    cost: number,
  ) => void;
  activateMultiplierBoost: () => void;
  claimMission: (missionId: string) => void;
  claimSeasonTier: (tier: number) => void;
  claimEventMilestone: (milestoneId: string) => void;
  claimAchievement: (achievementId: string) => void;
  claimDailyLogin: () => void;
  claimRushWordBonus: (runLettersMask: number) => void;
  drawDojoCapsule: (currencyMode: 'coins' | 'sakura') => void;
  fetchLeaderboard: () => void;
  searchPlayers: (query: string) => void;
  sendFriendRequest: (entry: LeaderboardEntry) => void;
  acceptFriendRequest: (
    requestId: string,
    fromUid: string,
    fromDisplayName: string,
    fromLevel: number,
  ) => void;
  declineFriendRequest: (requestId: string) => void;
  removeFriend: (friendUid: string) => void;
  sendFriendGift: (friendUid: string) => void;
  claimInboxMessage: (messageId: string) => void;
  claimAllInbox: () => void;
  purchaseUpgrade: (upgradeId: string, cost: number) => void;
  spendGemsForRevive: (cost: number) => void;
  signOut: () => void;
  clearChestReward: () => void;
  clearLoginReward: () => void;
  clearGachaResult: () => void;
  clearPurchaseEvent: () => void;
  clearToast: () => void;
  showToast: (message: string) => void;
  toggleBoost: (key: keyof ActiveRunBoosts) => void;
  consumeBoostFlagsAfterRun: () => void;
}

export function useGameProfile(): {
  profile: PlayerProfile;
  social: SocialBundle;
  searchResults: LeaderboardEntry[];
  chestReward: ChestReward | null;
  loginReward: LoginRewardResult | null;
  gachaResult: GachaDrawResult | null;
  purchaseEvent: PurchaseEvent | null;
  toastMessage: string | null;
  selectedBoosts: ActiveRunBoosts;
  actions: GameProfileActions;
} {
  const [profile, setProfile] = useState<PlayerProfile>(DEFAULT_FALLBACK_PROFILE);
  const profileRef = useRef<PlayerProfile>(profile);
  profileRef.current = profile;
  const pendingRushClaimMaskRef = useRef<number | null>(null);
  const [social, setSocial] = useState<SocialBundle>(EMPTY_SOCIAL);
  const [searchResults, setSearchResults] = useState<LeaderboardEntry[]>([]);
  const [chestReward, setChestReward] = useState<ChestReward | null>(null);
  const [loginReward, setLoginReward] = useState<LoginRewardResult | null>(null);
  const [gachaResult, setGachaResult] = useState<GachaDrawResult | null>(null);
  const [purchaseEvent, setPurchaseEvent] = useState<PurchaseEvent | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [selectedBoosts, setSelectedBoosts] = useState<ActiveRunBoosts>({
    useMagnet: false,
    useShield: false,
    useMultiplier: false,
    useHeadStart: false,
  });

  useEffect(() => {
    window.__ANIME_RUSH_BRIDGE_EVENT__ = (eventType: string, payload: unknown) => {
      if (!payload || typeof payload !== 'object') return;
      const obj = payload as Record<string, unknown>;
      switch (eventType) {
        case 'profile':
          setProfile((prev) => ({ ...prev, ...(obj as unknown as Partial<PlayerProfile>) }));
          if (
            pendingRushClaimMaskRef.current !== null &&
            typeof obj.rushLettersMask === 'number' &&
            ((obj.rushLettersMask | pendingRushClaimMaskRef.current) & 0x0f) === 0x0f
          ) {
            pendingRushClaimMaskRef.current = null;
            window.AndroidBridge?.claimRushWordBonus?.();
          }
          break;
        case 'socialBundle':
          setSocial({
            friends: Array.isArray(obj.friends) ? obj.friends : [],
            friendRequests: Array.isArray(obj.friendRequests) ? obj.friendRequests : [],
            inbox: Array.isArray(obj.inbox) ? obj.inbox : [],
            leaderboard: Array.isArray(obj.leaderboard) ? obj.leaderboard : [],
          });
          break;
        case 'leaderboard':
          if (Array.isArray(obj.entries)) {
            setSocial((prev) => ({
              ...prev,
              leaderboard: obj.entries as LeaderboardEntry[],
            }));
          }
          break;
        case 'playerSearch':
          if (Array.isArray(obj.entries)) {
            setSearchResults(obj.entries as LeaderboardEntry[]);
          }
          break;
        case 'chestReward':
          setChestReward(obj as unknown as ChestReward);
          break;
        case 'loginReward':
          setLoginReward(obj as unknown as LoginRewardResult);
          break;
        case 'gachaResult':
          setGachaResult(obj as unknown as GachaDrawResult);
          break;
        case 'rushWordReward':
          break;
        case 'purchaseSuccess': {
          const itemType = obj.itemType;
          const itemId = obj.itemId;
          if (
            typeof itemId === 'string' &&
            (itemType === 'hero' ||
              itemType === 'car' ||
              itemType === 'companion' ||
              itemType === 'consumable' ||
              itemType === 'chest')
          ) {
            setPurchaseEvent({ kind: itemType, itemId, timestamp: Date.now() });
          } else {
            setToastMessage('Achat confirmé et sauvegardé !');
          }
          break;
        }
        case 'upgradeSuccess': {
          const upgradeId = obj.upgradeId;
          if (typeof upgradeId === 'string') {
            setPurchaseEvent({ kind: 'upgrade', itemId: upgradeId, timestamp: Date.now() });
          } else {
            setToastMessage('Amélioration renforcée !');
          }
          break;
        }
        case 'toast':
          if (typeof obj.message === 'string') {
            setToastMessage(obj.message);
          }
          break;
        case 'error':
          if (typeof obj.message === 'string') {
            setToastMessage(obj.message);
          }
          break;
      }
    };

    window.AndroidBridge?.requestSyncAll?.();

    return () => {
      delete window.__ANIME_RUSH_BRIDGE_EVENT__;
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const syncAll = useCallback(() => {
    window.AndroidBridge?.requestSyncAll?.();
  }, []);

  const updateDisplayName = useCallback((name: string) => {
    if (window.AndroidBridge?.updateDisplayName) {
      window.AndroidBridge.updateDisplayName(name);
    } else {
      setProfile((p) => ({ ...p, displayName: name.trim().slice(0, 24) || p.displayName }));
      setToastMessage('Pseudo mis à jour !');
    }
  }, []);

  const equipLoadout = useCallback((heroId: string, companionId: string) => {
    setProfile((p) => ({ ...p, equippedHeroId: heroId, equippedCompanionId: companionId }));
    window.AndroidBridge?.equipLoadout?.(heroId, companionId);
  }, []);

  const equipCar = useCallback((carId: string) => {
    setProfile((p) => ({ ...p, equippedCarId: carId }));
    window.AndroidBridge?.equipCar?.(carId);
  }, []);

  const claimFreeChest = useCallback(() => {
    if (window.AndroidBridge?.claimFreeChest) {
      window.AndroidBridge.claimFreeChest();
    } else {
      if (profileRef.current.nextFreeChestAt > Date.now()) {
        setToastMessage('Le coffre gratuit n’est pas encore prêt.');
        return;
      }
      const nextAt = Date.now() + 4 * 60 * 60 * 1000;
      const reward: ChestReward = {
        coins: 250 + Math.min(profileRef.current.level * 25, 500),
        gems: 12,
        xp: 180,
        nextFreeChestAt: nextAt,
      };
      setChestReward(reward);
      setProfile((p) => ({
        ...p,
        coins: p.coins + reward.coins,
        gems: p.gems + reward.gems,
        ...addProfileXp(p, reward.xp),
        nextFreeChestAt: nextAt,
      }));
    }
  }, []);

  const recordRunResult = useCallback((t: RunTelemetry) => {
    if (window.AndroidBridge?.recordRunResult) {
      window.AndroidBridge.recordRunResult(
        t.score,
        t.distance,
        t.coinsEarned,
        t.sakuraTokensEarned,
        t.jumps,
        t.slides,
        t.consumedMagnet,
        t.consumedShield,
        t.consumedMultiplier,
        t.consumedHeadStart,
        t.nearMisses,
        t.shibaActivations,
        t.carDistance,
        t.trainJumps,
        t.rushLettersMaskEarned,
      );
    } else {
      setProfile((p) => {
        const today = getTodayUtcKey();
        const todayDate = new Date(`${today}T00:00:00Z`);
        const weekKey = getLocalWeeklyResetKey(todayDate);
        const day = p.dailyMissionResetKey === today;
        const week = p.weeklyMissionResetKey === weekKey;
        const bestScore = Math.max(p.bestScore, t.score);
        const totalDistance = p.totalDistance + t.distance;
        const eventSakuraTokens = p.eventSakuraTokens + t.sakuraTokensEarned;
        const xpEarned = Math.max(40, Math.floor(t.distance / 8 + t.coinsEarned * 2 + 60));
        const seasonXpEarned = Math.max(20, Math.floor(t.distance / 12 + t.sakuraTokensEarned * 5 + 25));
        const boostActive = t.consumedMultiplier || p.multiplierExpiresAt > Date.now();
        const profileWithXp = { ...p, ...addProfileXp(p, xpEarned) };
        const profileWithSeason = { ...profileWithXp, ...addSeasonXp(p, seasonXpEarned) };
        const collectionIds = new Set(p.collectionIds);
        if (totalDistance >= 500) collectionIds.add('card_torii_sanctuary');
        if (t.sakuraTokensEarned >= 5 || eventSakuraTokens >= 20) collectionIds.add('card_sakura_express');
        if (bestScore >= 5000) collectionIds.add('card_fuji_dawn');
        return {
          ...profileWithSeason,
          coins: p.coins + t.coinsEarned,
          bestScore,
          totalDistance,
          totalRuns: p.totalRuns + 1,
          totalCoinsCollected: p.totalCoinsCollected + t.coinsEarned,
          totalJumps: p.totalJumps + t.jumps,
          totalSlides: p.totalSlides + t.slides,
          eventSakuraTokens,
          activeMultiplier: boostActive ? 5 : 1,
          multiplierExpiresAt: boostActive
            ? t.consumedMultiplier
              ? Date.now() + 15 * 60 * 1000
              : p.multiplierExpiresAt
            : 0,
          inventoryMagnets: Math.max(0, p.inventoryMagnets - Number(t.consumedMagnet)),
          inventoryShields: Math.max(0, p.inventoryShields - Number(t.consumedShield)),
          inventoryMultipliers: Math.max(0, p.inventoryMultipliers - Number(t.consumedMultiplier)),
          inventoryHeadStarts: Math.max(0, p.inventoryHeadStarts - Number(t.consumedHeadStart)),
          collectionIds: Array.from(collectionIds),
          dailyMissionCoins: (day ? p.dailyMissionCoins : 0) + t.coinsEarned,
          dailyMissionRuns: (day ? p.dailyMissionRuns : 0) + 1,
          dailyNearMisses: (day ? p.dailyNearMisses : 0) + t.nearMisses,
          dailyShibaUses: (day ? p.dailyShibaUses : 0) + t.shibaActivations,
          dailyMissionCoinsClaimed: day && p.dailyMissionCoinsClaimed,
          dailyMissionRunsClaimed: day && p.dailyMissionRunsClaimed,
          dailyNearMissesClaimed: day && p.dailyNearMissesClaimed,
          dailyShibaUsesClaimed: day && p.dailyShibaUsesClaimed,
          dailyMissionResetKey: today,
          weeklyMissionDistance: (week ? p.weeklyMissionDistance : 0) + t.distance,
          weeklyMissionJumps: (week ? p.weeklyMissionJumps : 0) + t.jumps,
          weeklyCarDistance: (week ? p.weeklyCarDistance : 0) + t.carDistance,
          weeklyTrainJumps: (week ? p.weeklyTrainJumps : 0) + t.trainJumps,
          weeklyMissionDistanceClaimed: week && p.weeklyMissionDistanceClaimed,
          weeklyMissionJumpsClaimed: week && p.weeklyMissionJumpsClaimed,
          weeklyCarDistanceClaimed: week && p.weeklyCarDistanceClaimed,
          weeklyTrainJumpsClaimed: week && p.weeklyTrainJumpsClaimed,
          weeklyMissionResetKey: weekKey,
          rushLettersMask: p.rushLettersMask | (t.rushLettersMaskEarned & 0x0f),
        };
      });
    }
  }, []);

  const purchaseShopItem = useCallback(
    (
      itemType: 'hero' | 'companion' | 'car' | 'consumable' | 'chest',
      itemId: string,
      currency: 'coins' | 'gems',
      cost: number,
    ) => {
      if (window.AndroidBridge?.purchaseShopItem) {
        window.AndroidBridge.purchaseShopItem(itemType, itemId, currency, cost);
      } else {
        const snap = profileRef.current;
        const canPay = currency === 'coins' ? snap.coins >= cost : snap.gems >= cost;
        if (!canPay) {
          setToastMessage(currency === 'coins' ? 'Pièces insuffisantes' : 'Gemmes insuffisantes');
          return;
        }
        setProfile((p) => {
          const stillCanPay = currency === 'coins' ? p.coins >= cost : p.gems >= cost;
          if (!stillCanPay) return p;
          const nextCoins = currency === 'coins' ? p.coins - cost : p.coins;
          const nextGems = currency === 'gems' ? p.gems - cost : p.gems;
          if (itemType === 'hero') {
            return {
              ...p,
              coins: nextCoins,
              gems: nextGems,
              unlockedHeroIds: Array.from(new Set([...p.unlockedHeroIds, itemId])),
              equippedHeroId: itemId,
            };
          }
          if (itemType === 'companion') {
            return {
              ...p,
              coins: nextCoins,
              gems: nextGems,
              unlockedCompanionIds: Array.from(new Set([...p.unlockedCompanionIds, itemId])),
              equippedCompanionId: itemId,
            };
          }
          if (itemType === 'car') {
            return {
              ...p,
              coins: nextCoins,
              gems: nextGems,
              unlockedCarIds: Array.from(new Set([...p.unlockedCarIds, itemId])),
              equippedCarId: itemId,
            };
          }
          if (itemType === 'consumable') {
            if (itemId === 'activate_x5_now') {
              return {
                ...p,
                coins: nextCoins,
                gems: nextGems,
                activeMultiplier: 5,
                multiplierExpiresAt: Date.now() + 15 * 60 * 1000,
              };
            }
            return {
              ...p,
              coins: nextCoins,
              gems: nextGems,
              inventoryMagnets: p.inventoryMagnets + (itemId === 'magnet' ? 1 : 0),
              inventoryShields: p.inventoryShields + (itemId === 'shield' ? 1 : 0),
              inventoryMultipliers: p.inventoryMultipliers + (itemId === 'multiplier_x5' ? 1 : 0),
              inventoryHeadStarts: p.inventoryHeadStarts + (itemId === 'headstart' ? 1 : 0),
            };
          }
          if (itemType === 'chest') {
            const bonusCoins = itemId === 'sakura_chest' ? 800 : 350;
            const bonusGems = itemId === 'sakura_chest' ? 30 : 0;
            return {
              ...p,
              coins: nextCoins + bonusCoins,
              gems: nextGems + bonusGems,
              inventoryMagnets: p.inventoryMagnets + 1,
              inventoryShields: p.inventoryShields + 1,
            };
          }
          return { ...p, coins: nextCoins, gems: nextGems };
        });
        setPurchaseEvent({ kind: itemType, itemId, timestamp: Date.now() });
      }
    },
    [],
  );

  const activateMultiplierBoost = useCallback(() => {
    if (window.AndroidBridge?.activateMultiplierBoost) {
      window.AndroidBridge.activateMultiplierBoost();
      return;
    }
    setProfile((p) => {
      if (p.inventoryMultipliers < 1) {
        setToastMessage('Aucun multiplicateur x5 disponible.');
        return p;
      }
      return {
        ...p,
        inventoryMultipliers: p.inventoryMultipliers - 1,
        activeMultiplier: 5,
        multiplierExpiresAt: Date.now() + 15 * 60 * 1000,
      };
    });
  }, []);

  const claimMission = useCallback((missionId: string) => {
    if (window.AndroidBridge?.claimMission) {
      window.AndroidBridge.claimMission(missionId);
      return;
    }
    const mission = MISSIONS_CATALOG.find((item) => item.id === missionId);
    if (!mission) return;
    const snapshot = profileRef.current;
    if (mission.isClaimed(snapshot) || mission.getProgress(snapshot) < mission.target) return;
    setProfile((p) => {
      if (mission.isClaimed(p) || mission.getProgress(p) < mission.target) return p;
      const progressField = {
        daily_coins: 'dailyMissionCoinsClaimed',
        daily_runs: 'dailyMissionRunsClaimed',
        daily_nearmiss: 'dailyNearMissesClaimed',
        daily_shiba: 'dailyShibaUsesClaimed',
        weekly_distance: 'weeklyMissionDistanceClaimed',
        weekly_jumps: 'weeklyMissionJumpsClaimed',
        weekly_car_dist: 'weeklyCarDistanceClaimed',
        weekly_train_jumps: 'weeklyTrainJumpsClaimed',
      }[mission.id];
      const rewardCoinsByMission = {
        daily_coins: 1000,
        daily_runs: 600,
        daily_nearmiss: 900,
        daily_shiba: 1200,
        weekly_distance: 0,
        weekly_jumps: 1500,
        weekly_car_dist: 0,
        weekly_train_jumps: 1800,
      }[mission.id];
      const rewardGemsByMission = {
        daily_coins: 0,
        daily_runs: 10,
        daily_nearmiss: 10,
        daily_shiba: 0,
        weekly_distance: 50,
        weekly_jumps: 20,
        weekly_car_dist: 35,
        weekly_train_jumps: 25,
      }[mission.id];
      return {
        ...p,
        [progressField]: true,
        coins: p.coins + rewardCoinsByMission[mission.id],
        gems: p.gems + rewardGemsByMission[mission.id],
        ...addSeasonXp(p, mission.seasonXp),
      };
    });
  }, []);

  const claimSeasonTier = useCallback((tier: number) => {
    if (window.AndroidBridge?.claimSeasonTier) {
      window.AndroidBridge.claimSeasonTier(tier);
      return;
    }
    const reward = SEASON_TIERS.find((item) => item.tier === tier);
    if (!reward) return;
    setProfile((p) => {
      if (tier > p.seasonLevel || p.claimedSeasonTiers.includes(tier)) return p;
      return {
        ...p,
        claimedSeasonTiers: [...p.claimedSeasonTiers, tier],
        coins: p.coins + reward.coinsReward,
        gems: p.gems + reward.gemsReward,
        inventoryMultipliers: p.inventoryMultipliers + (tier === 5 ? 1 : 0),
      };
    });
  }, []);

  const claimEventMilestone = useCallback((milestoneId: string) => {
    if (window.AndroidBridge?.claimEventMilestone) {
      window.AndroidBridge.claimEventMilestone(milestoneId);
      return;
    }
    const milestone = EVENT_MILESTONES.find((item) => item.id === milestoneId);
    if (!milestone) return;
    setProfile((p) => {
      if (p.eventSakuraTokens < milestone.requiredTokens || p.claimedEventMilestones.includes(milestoneId)) return p;
      return {
        ...p,
        claimedEventMilestones: [...p.claimedEventMilestones, milestoneId],
        coins: p.coins + milestone.rewardCoins,
        gems: p.gems + milestone.rewardGems,
        collectionIds: milestoneId === 'sakura_80' && !p.collectionIds.includes('card_sakura_spirit')
          ? [...p.collectionIds, 'card_sakura_spirit']
          : p.collectionIds,
      };
    });
  }, []);

  const claimAchievement = useCallback((achievementId: string) => {
    if (window.AndroidBridge?.claimAchievement) {
      window.AndroidBridge.claimAchievement(achievementId);
      return;
    }
    const achievement = ACHIEVEMENTS_CATALOG.find((item) => item.id === achievementId);
    if (!achievement) return;
    setProfile((p) => {
      if (achievement.getCurrent(p) < achievement.target || p.claimedAchievementIds.includes(achievementId)) return p;
      return {
        ...p,
        claimedAchievementIds: [...p.claimedAchievementIds, achievementId],
        gems: p.gems + achievement.rewardGems,
        ...addProfileXp(p, achievement.rewardXp),
      };
    });
  }, []);

  const claimDailyLogin = useCallback(() => {
    if (window.AndroidBridge?.claimDailyLogin) {
      window.AndroidBridge.claimDailyLogin();
    } else {
      const today = getTodayUtcKey();
      setProfile((p) => {
        if (p.loginLastClaimKey === today) {
          setToastMessage('Récompense quotidienne déjà réclamée aujourd’hui.');
          return p;
        }
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const nextDay = p.loginLastClaimKey === yesterday && p.loginStreakDay < 7
          ? p.loginStreakDay + 1
          : 1;
        const def = DAILY_LOGIN_REWARDS[nextDay - 1] ?? DAILY_LOGIN_REWARDS[0];
        const previewReward: LoginRewardResult = {
          day: nextDay,
          title: def.title,
          summary: def.summary,
          coins: [400, 0, 300, 1000, 0, 500, 2500][nextDay - 1],
          gems: [0, 15, 0, 10, 0, 30, 50][nextDay - 1],
          magnets: nextDay === 3 ? 1 : 0,
          shields: nextDay === 3 ? 1 : 0,
          multipliers: nextDay === 5 ? 1 : 0,
          headStarts: nextDay === 5 ? 1 : 0,
          sakuraTokens: nextDay === 7 ? 15 : 0,
        };
        setLoginReward(previewReward);
        return {
          ...p,
          coins: p.coins + previewReward.coins,
          gems: p.gems + previewReward.gems,
          inventoryMagnets: p.inventoryMagnets + previewReward.magnets,
          inventoryShields: p.inventoryShields + previewReward.shields,
          inventoryMultipliers: p.inventoryMultipliers + previewReward.multipliers,
          inventoryHeadStarts: p.inventoryHeadStarts + previewReward.headStarts,
          eventSakuraTokens: p.eventSakuraTokens + previewReward.sakuraTokens,
          loginStreakDay: nextDay,
          loginLastClaimKey: today,
        };
      });
    }
  }, []);

  const claimRushWordBonus = useCallback((runLettersMask: number) => {
    if (window.AndroidBridge?.claimRushWordBonus) {
      pendingRushClaimMaskRef.current = runLettersMask & 0x0f;
    } else {
      setProfile((p) => {
        if (((p.rushLettersMask | runLettersMask) & 0x0f) !== 0x0f) return p;
        setToastMessage('Mot R-U-S-H complété ! +400 pièces & +25 gemmes !');
        return {
          ...p,
          coins: p.coins + 400,
          gems: p.gems + 25,
          ...addSeasonXp(p, 100),
          rushLettersMask: 0,
          rushWordsCompleted: p.rushWordsCompleted + 1,
        };
      });
    }
  }, []);

  const drawDojoCapsule = useCallback((currencyMode: 'coins' | 'sakura') => {
    if (window.AndroidBridge?.drawDojoCapsule) {
      window.AndroidBridge.drawDojoCapsule(currencyMode);
    } else {
      setProfile((p) => {
        if (currencyMode === 'coins' && p.coins < CAPSULE_DOJO_COSTS.coins) {
          setToastMessage(`Il faut ${CAPSULE_DOJO_COSTS.coins} pièces.`);
          return p;
        }
        if (currencyMode === 'sakura' && p.eventSakuraTokens < CAPSULE_DOJO_COSTS.sakura) {
          setToastMessage(`Il faut ${CAPSULE_DOJO_COSTS.sakura} jetons Sakura.`);
          return p;
        }
        const coinsSpent = currencyMode === 'coins' ? CAPSULE_DOJO_COSTS.coins : 0;
        const sakuraSpent = currencyMode === 'sakura' ? CAPSULE_DOJO_COSTS.sakura : 0;
        const roll = Math.random() * 100;
        const selected = CAPSULE_DOJO_ODDS.find((entry) => {
          const chance = Number.parseInt(entry.chanceLabel, 10);
          const cumulative = CAPSULE_DOJO_ODDS.slice(0, CAPSULE_DOJO_ODDS.indexOf(entry) + 1)
            .reduce((sum, item) => sum + Number.parseInt(item.chanceLabel, 10), 0);
          return roll < cumulative && roll >= cumulative - chance;
        }) ?? CAPSULE_DOJO_ODDS[0];
        const candidates = [
          { type: 'companion', id: 'sakura_shiba', name: 'Shiba Sakura' },
          { type: 'companion', id: 'shiba_cyber', name: 'Cyber Shiba' },
          { type: 'car', id: 'sakura_spider', name: 'Sakura Spider' },
          { type: 'car', id: 'cyber_kitsune', name: 'Cyber Kitsune EV' },
          { type: 'hero', id: 'dragnir', name: 'Dragnir' },
          { type: 'hero', id: 'sigma', name: 'Sigma' },
        ].filter((item) => {
          if (item.type === 'hero') return !p.unlockedHeroIds.includes(item.id);
          if (item.type === 'car') return !p.unlockedCarIds.includes(item.id);
          return !p.unlockedCompanionIds.includes(item.id);
        });
        const unlocked = selected.id === 'legend_unlock' && candidates.length > 0
          ? candidates[Math.floor(Math.random() * candidates.length)]
          : null;
        const fallbackLegend = selected.id === 'legend_unlock' && !unlocked;
        const outcomes: Record<string, GachaDrawResult> = {
          boost_pack: {
            rewardId: 'boost_pack', title: 'Pack Dojo Tactique', rarity: 'Rare',
            description: '+1 Aimant Neko, +1 Bouclier Dojo et +1 Turbo Départ !',
            coinsAdded: 0, gemsAdded: 0, sakuraAdded: 0, unlockedType: '', unlockedId: '',
          },
          mult_x5_pack: {
            rewardId: 'mult_x5_pack', title: 'Surcharge Score x5', rarity: 'Épique',
            description: '+1 Multiplicateur x5 et +300 Pièces bonus !',
            coinsAdded: 300, gemsAdded: 0, sakuraAdded: 0, unlockedType: '', unlockedId: '',
          },
          coins_jackpot: {
            rewardId: 'coins_jackpot', title: 'Pluie d’Or Shibuya', rarity: 'Rare',
            description: '+1 200 Pièces ajoutées à votre coffre !',
            coinsAdded: 1200, gemsAdded: 0, sakuraAdded: 0, unlockedType: '', unlockedId: '',
          },
          gems_crate: {
            rewardId: 'gems_crate', title: 'Cristaux Néon', rarity: 'Épique',
            description: '+18 Gemmes étincelantes pour le Showroom !',
            coinsAdded: 0, gemsAdded: 18, sakuraAdded: 0, unlockedType: '', unlockedId: '',
          },
          sakura_bless: {
            rewardId: 'sakura_bless', title: 'Bénédiction Sakura', rarity: 'Épique',
            description: '+10 Jetons Sakura et +400 Pièces !',
            coinsAdded: 400, gemsAdded: 0, sakuraAdded: 10, unlockedType: '', unlockedId: '',
          },
          mythic_refund: {
            rewardId: 'mythic_refund', title: 'Jackpot Impérial', rarity: 'Légendaire',
            description: 'Lot mystère déjà possédé : +35 Gemmes et +1 500 Pièces !',
            coinsAdded: 1500, gemsAdded: 35, sakuraAdded: 0, unlockedType: '', unlockedId: '',
          },
        };
        const previewOutcome: GachaDrawResult = unlocked
          ? {
              rewardId: `unlock_${unlocked.id}`,
              title: `DÉBLOCAGE : ${unlocked.name}`,
              rarity: 'Légendaire',
              description: `Incroyable ! ${unlocked.name} est débloqué et équipé automatiquement !`,
              coinsAdded: 0,
              gemsAdded: 0,
              sakuraAdded: 0,
              unlockedType: unlocked.type,
              unlockedId: unlocked.id,
            }
          : outcomes[fallbackLegend ? 'mythic_refund' : selected.id];
        setGachaResult(previewOutcome);
        return {
          ...p,
          coins: p.coins - coinsSpent + previewOutcome.coinsAdded,
          gems: p.gems + previewOutcome.gemsAdded,
          eventSakuraTokens: p.eventSakuraTokens - sakuraSpent + previewOutcome.sakuraAdded,
          inventoryMagnets: p.inventoryMagnets + (selected.id === 'boost_pack' ? 1 : 0),
          inventoryShields: p.inventoryShields + (selected.id === 'boost_pack' ? 1 : 0),
          inventoryHeadStarts: p.inventoryHeadStarts + (selected.id === 'boost_pack' ? 1 : 0),
          inventoryMultipliers: p.inventoryMultipliers + (selected.id === 'mult_x5_pack' ? 1 : 0),
          unlockedHeroIds: unlocked?.type === 'hero' ? [...p.unlockedHeroIds, unlocked.id] : p.unlockedHeroIds,
          unlockedCarIds: unlocked?.type === 'car' ? [...p.unlockedCarIds, unlocked.id] : p.unlockedCarIds,
          unlockedCompanionIds: unlocked?.type === 'companion'
            ? [...p.unlockedCompanionIds, unlocked.id]
            : p.unlockedCompanionIds,
          equippedHeroId: unlocked?.type === 'hero' ? unlocked.id : p.equippedHeroId,
          equippedCarId: unlocked?.type === 'car' ? unlocked.id : p.equippedCarId,
          equippedCompanionId: unlocked?.type === 'companion' ? unlocked.id : p.equippedCompanionId,
          gachaDraws: p.gachaDraws + 1,
        };
      });
    }
  }, []);

  const fetchLeaderboard = useCallback(() => {
    if (window.AndroidBridge?.fetchLeaderboard) {
      window.AndroidBridge.fetchLeaderboard();
      return;
    }
    const p = profileRef.current;
    setSocial((current) => ({
      ...current,
      leaderboard: [{
        uid: p.uid,
        displayName: p.displayName,
        level: p.level,
        bestScore: p.bestScore,
        equippedHeroId: p.equippedHeroId,
        equippedCompanionId: p.equippedCompanionId,
      }],
    }));
  }, []);

  const searchPlayers = useCallback((query: string) => {
    if (window.AndroidBridge?.searchPlayers) {
      window.AndroidBridge.searchPlayers(query);
      return;
    }
    const p = profileRef.current;
    const normalizedQuery = query.trim().toLocaleLowerCase();
    setSearchResults(normalizedQuery && p.displayName.toLocaleLowerCase().includes(normalizedQuery)
      ? [{
          uid: p.uid,
          displayName: p.displayName,
          level: p.level,
          bestScore: p.bestScore,
          equippedHeroId: p.equippedHeroId,
          equippedCompanionId: p.equippedCompanionId,
        }]
      : []);
  }, []);

  const sendFriendRequest = useCallback((entry: LeaderboardEntry) => {
    if (window.AndroidBridge?.sendFriendRequest) {
      window.AndroidBridge.sendFriendRequest(
        entry.uid,
        entry.displayName,
        entry.level,
        entry.bestScore,
        entry.equippedHeroId,
        entry.equippedCompanionId,
      );
    } else {
      setToastMessage('Les demandes d’amis sont disponibles uniquement dans l’application Android.');
    }
  }, []);

  const acceptFriendRequest = useCallback(
    (requestId: string, fromUid: string, fromDisplayName: string, fromLevel: number) => {
      if (window.AndroidBridge?.acceptFriendRequest) {
        window.AndroidBridge.acceptFriendRequest(requestId, fromUid, fromDisplayName, fromLevel);
      } else {
        setToastMessage('La gestion des amis est disponible uniquement dans l’application Android.');
      }
    },
    [],
  );

  const declineFriendRequest = useCallback((requestId: string) => {
    if (window.AndroidBridge?.declineFriendRequest) {
      window.AndroidBridge.declineFriendRequest(requestId);
    } else {
      setToastMessage('La gestion des amis est disponible uniquement dans l’application Android.');
    }
  }, []);

  const removeFriend = useCallback((friendUid: string) => {
    if (window.AndroidBridge?.removeFriend) {
      window.AndroidBridge.removeFriend(friendUid);
    } else {
      setToastMessage('La gestion des amis est disponible uniquement dans l’application Android.');
    }
  }, []);

  const sendFriendGift = useCallback((friendUid: string) => {
    if (window.AndroidBridge?.sendFriendGift) {
      window.AndroidBridge.sendFriendGift(friendUid);
    } else {
      setToastMessage('Les cadeaux entre amis sont disponibles uniquement dans l’application Android.');
    }
  }, []);

  const claimInboxMessage = useCallback((messageId: string) => {
    if (window.AndroidBridge?.claimInboxMessage) {
      window.AndroidBridge.claimInboxMessage(messageId);
      return;
    }
    const message = social.inbox.find((item) => item.id === messageId && !item.claimed);
    if (!message) return;
    setSocial((current) => ({
      ...current,
      inbox: current.inbox.map((item) => item.id === messageId ? { ...item, claimed: true, read: true } : item),
    }));
    setProfile((p) => ({
      ...p,
      coins: p.coins + message.rewardCoins,
      gems: p.gems + message.rewardGems,
    }));
  }, [social.inbox]);

  const claimAllInbox = useCallback(() => {
    if (window.AndroidBridge?.claimAllInbox) {
      window.AndroidBridge.claimAllInbox();
      return;
    }
    const claimable = social.inbox.filter((item) => !item.claimed);
    if (claimable.length === 0) return;
    setSocial((current) => ({
      ...current,
      inbox: current.inbox.map((item) => ({ ...item, claimed: true, read: true })),
    }));
    setProfile((p) => ({
      ...p,
      coins: p.coins + claimable.reduce((total, item) => total + item.rewardCoins, 0),
      gems: p.gems + claimable.reduce((total, item) => total + item.rewardGems, 0),
    }));
  }, [social.inbox]);

  const purchaseUpgrade = useCallback((upgradeId: string, cost: number) => {
    if (window.AndroidBridge?.purchaseUpgrade) {
      window.AndroidBridge.purchaseUpgrade(upgradeId, cost);
    } else {
      const snap = profileRef.current;
      const field =
        upgradeId === 'upgrade_magnet'
          ? 'upgradeMagnetLevel'
          : upgradeId === 'upgrade_car'
            ? 'upgradeCarLevel'
            : upgradeId === 'upgrade_shield'
              ? 'upgradeShieldLevel'
              : 'upgradeScoreLevel';
      if (snap.coins < cost || snap[field] >= 5) return;
      setProfile((p) => {
        if (p.coins < cost || p[field] >= 5) return p;
        return { ...p, coins: p.coins - cost, [field]: p[field] + 1 };
      });
      setPurchaseEvent({ kind: 'upgrade', itemId: upgradeId, timestamp: Date.now() });
    }
  }, []);

  const spendGemsForRevive = useCallback((cost: number) => {
    if (window.AndroidBridge?.spendGemsForRevive) {
      window.AndroidBridge.spendGemsForRevive(cost);
    } else {
      setProfile((p) => (p.gems >= cost ? { ...p, gems: p.gems - cost } : p));
      setToastMessage('Seconde chance activée !');
    }
  }, []);

  const signOut = useCallback(() => {
    window.AndroidBridge?.signOut?.();
  }, []);

  const clearChestReward = useCallback(() => setChestReward(null), []);
  const clearLoginReward = useCallback(() => setLoginReward(null), []);
  const clearGachaResult = useCallback(() => setGachaResult(null), []);
  const clearPurchaseEvent = useCallback(() => setPurchaseEvent(null), []);
  const clearToast = useCallback(() => setToastMessage(null), []);
  const showToast = useCallback((message: string) => setToastMessage(message), []);

  const toggleBoost = useCallback(
    (key: keyof ActiveRunBoosts) => {
      setSelectedBoosts((prev) => {
        if (key === 'useMagnet' && profile.inventoryMagnets <= 0 && !prev.useMagnet) return prev;
        if (key === 'useShield' && profile.inventoryShields <= 0 && !prev.useShield) return prev;
        if (key === 'useMultiplier' && profile.inventoryMultipliers <= 0 && !prev.useMultiplier)
          return prev;
        if (key === 'useHeadStart' && profile.inventoryHeadStarts <= 0 && !prev.useHeadStart)
          return prev;
        return { ...prev, [key]: !prev[key] };
      });
    },
    [
      profile.inventoryHeadStarts,
      profile.inventoryMagnets,
      profile.inventoryMultipliers,
      profile.inventoryShields,
    ],
  );

  const consumeBoostFlagsAfterRun = useCallback(() => {
    setSelectedBoosts({
      useMagnet: false,
      useShield: false,
      useMultiplier: false,
      useHeadStart: false,
    });
  }, []);

  return {
    profile,
    social,
    searchResults,
    chestReward,
    loginReward,
    gachaResult,
    purchaseEvent,
    toastMessage,
    selectedBoosts,
    actions: {
      syncAll,
      updateDisplayName,
      equipLoadout,
      equipCar,
      claimFreeChest,
      recordRunResult,
      purchaseShopItem,
      activateMultiplierBoost,
      claimMission,
      claimSeasonTier,
      claimEventMilestone,
      claimAchievement,
      claimDailyLogin,
      claimRushWordBonus,
      drawDojoCapsule,
      fetchLeaderboard,
      searchPlayers,
      sendFriendRequest,
      acceptFriendRequest,
      declineFriendRequest,
      removeFriend,
      sendFriendGift,
      claimInboxMessage,
      claimAllInbox,
      purchaseUpgrade,
      spendGemsForRevive,
      signOut,
      clearChestReward,
      clearLoginReward,
      clearGachaResult,
      clearPurchaseEvent,
      clearToast,
      showToast,
      toggleBoost,
      consumeBoostFlagsAfterRun,
    },
  };
}
