'use client';

import React from 'react';
import { Ad } from '../types';

interface AdZoneProps {
  placement: string;
  ads: Ad[];
}

const AdZone: React.FC<AdZoneProps> = ({ placement, ads }) => {
  const activeAds = ads.filter(ad => ad.placement === placement);

  if (activeAds.length === 0) return null;

  return (
    <div className={`ad-zone-${placement} my-6 w-full flex flex-col items-center gap-4`}>
      {activeAds.map(ad => (
        <div 
          key={ad.id} 
          className="w-full max-w-4xl glass rounded-2xl overflow-hidden p-4 border border-white/5 flex flex-col items-center justify-center min-h-[100px]"
          dangerouslySetInnerHTML={{ __html: ad.code }}
        />
      ))}
    </div>
  );
};

export default AdZone;
