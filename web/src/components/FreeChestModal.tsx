import React from 'react';
import { ChestReward } from '../types/game';
import { BoltIcon, CoinIcon, GemIcon } from './Icons';
import { ChestOpeningModal, ChestRevealItem, LootSoundKind } from './PurchaseShowcaseModal';

interface FreeChestModalProps {
  reward: ChestReward;
  onRevealItem?: (kind: LootSoundKind) => void;
  onClose: () => void;
}

export const FreeChestModal: React.FC<FreeChestModalProps> = ({
  reward,
  onRevealItem,
  onClose,
}) => {
  const items: ChestRevealItem[] = [];

  if (reward.coins > 0) {
    items.push({
      id: 'free-coins',
      soundKind: 'coins',
      kicker: 'COFFRE GRATUIT',
      rarityLabel: 'TRÉSOR',
      title: `+${reward.coins.toLocaleString('fr-FR')} Pièces`,
      subtitle: 'Or du Dojo ajouté à votre bourse !',
      shortLabel: `+${reward.coins.toLocaleString('fr-FR')}`,
      accent: '#facc15',
      visual: <CoinIcon size={58} />,
      miniIcon: <CoinIcon size={14} />,
    });
  }

  if (reward.gems > 0) {
    items.push({
      id: 'free-gems',
      soundKind: 'gems',
      kicker: 'COFFRE GRATUIT',
      rarityLabel: 'ÉPIQUE',
      title: `+${reward.gems} Gemmes`,
      subtitle: 'Cristaux offerts pour le Showroom !',
      shortLabel: `+${reward.gems} Gemmes`,
      accent: '#c084fc',
      visual: <GemIcon size={58} />,
      miniIcon: <GemIcon size={14} />,
    });
  }

  if (reward.xp > 0) {
    items.push({
      id: 'free-xp',
      soundKind: 'boost',
      kicker: 'COFFRE GRATUIT',
      rarityLabel: 'EXPÉRIENCE',
      title: `+${reward.xp} XP de compte`,
      subtitle: 'Fait progresser votre niveau de coureur !',
      shortLabel: `+${reward.xp} XP`,
      accent: '#38bdf8',
      visual: (
        <span className="purchase-showcase-glyph" style={{ color: '#38bdf8' }}>
          XP
        </span>
      ),
      miniIcon: <BoltIcon size={14} />,
    });
  }

  return (
    <ChestOpeningModal
      modalKey={`free-chest-${reward.nextFreeChestAt}`}
      variant="chest"
      boxTitle="COFFRE GRATUIT DU DOJO"
      items={items}
      ctaLabel="SUPER !"
      backdropTestId="chest-reward-backdrop"
      cardTestId="chest-reward-modal"
      closeBtnTestId="close-chest-reward"
      onRevealItem={onRevealItem}
      onClose={onClose}
    />
  );
};
