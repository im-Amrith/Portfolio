import { createContext, useContext } from 'react';

export const RiftCtx = createContext(null);
// Navigate through the rift transition: const go = useRift(); go('/projects')
export const useRift = () => useContext(RiftCtx);
