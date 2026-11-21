import React from 'react';
import { ChestReward } from '../types/game';
import { ChestIcon } from './Icons';
import { ShowcaseDialog } from './PurchaseShowcaseModal';

interface FreeChestModalProps {
  reward: ChestReward;
  onClose: () => void;
}

export const FreeChestModal: React.FC<FreeChestModalProps> = ({ reward, onClose }) => {
  return (
    <ShowcaseDialog
      modalKey={`free-chest-${reward.nextFreeChestAt}`}
      kicker="COFFRE GRATUIT OUVERT !"
      rarityLabel="CADEAU DOJO"
      accent="#facc15"
      title="Coffre du Dojo"
      subtitle="Récompenses offertes et ajoutées à votre compte !"
      visualFallback={<ChestIcon size={64} />}
      lootChips={[
        {
          label: `+${reward.coins.toLocaleString('fr-FR')} Pièces`,
          color: '#facc15',
          iconKind: 'coins',
        },
        {
          label: `+${reward.gems} Gemmes`,
          color: '#c084fc',
          iconKind: 'gems',
        },
        {
          label: `+${reward.xp} XP de compte`,
          color: '#38bdf8',
        },
      ]}
      ctaLabel="SUPER !"
      backdropTestId="chest-reward-backdrop"
      cardTestId="chest-reward-modal"
      closeBtnTestId="close-chest-reward"
      onClose={onClose}
    />
  );
};
