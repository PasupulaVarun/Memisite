import { useState } from 'react';
import { Blend, Camera, Ellipsis, Images, Sticker, Type, type LucideIcon } from 'lucide-react';

export type StudioTab =
  'studio' | 'memes' | 'effects' | 'backgrounds' | 'captions' | 'gestures' | 'creations' | 'device-check';
interface Item {
  id: StudioTab;
  label: string;
  icon?: LucideIcon;
  short?: string;
}
const primary: Item[] = [
  { id: 'studio', label: 'Studio', icon: Camera },
  { id: 'memes', label: 'Memes', icon: Images },
  { id: 'effects', label: 'Effects', icon: Sticker },
  { id: 'backgrounds', label: 'Backgrounds', icon: Blend, short: 'Scene' },
  { id: 'captions', label: 'Captions', icon: Type, short: 'Text' },
];
const secondary: Item[] = [
  { id: 'gestures', label: 'Gesture Lab' },
  { id: 'creations', label: 'My Creations' },
  { id: 'device-check', label: 'Device Check' },
];

interface StudioNavigationProps {
  activeTab: StudioTab;
  onChange: (tab: StudioTab) => void;
}

export function StudioNavigation({ activeTab, onChange }: StudioNavigationProps) {
  const [expanded, setExpanded] = useState(false);
  const tools = secondary.some((item) => item.id === activeTab);
  function tab(item: Item) {
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        aria-label={item.label}
        className={'workspace-nav__link' + (activeTab === item.id ? ' is-active' : '')}
        aria-current={activeTab === item.id ? 'page' : undefined}
        aria-pressed={activeTab === item.id}
        onClick={() => {
          onChange(item.id);
          setExpanded(false);
        }}
      >
        {Icon && <Icon size={18} />}
        <span>{item.label}</span>
        {item.short && <span className="compact-label">{item.short}</span>}
      </button>
    );
  }
  return (
    <nav
      className="workspace-nav"
      aria-label="Studio tools"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setExpanded(false);
      }}
    >
      <div className="workspace-nav__links">
        {primary.map(tab)}
        <button
          type="button"
          className={'workspace-nav__link' + (tools ? ' is-active' : '')}
          aria-expanded={expanded}
          aria-controls="more-tools"
          onClick={() => setExpanded((v) => !v)}
        >
          <Ellipsis size={18} />
          More
        </button>
      </div>
      <div id="more-tools" hidden={!expanded}>
        {secondary.map(tab)}
      </div>
    </nav>
  );
}
