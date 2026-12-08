export type StudioTab = 'studio' | 'memes' | 'effects' | 'backgrounds' | 'captions' | 'gestures' | 'creations' | 'device-check';

const navigationItems: { id: StudioTab; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'memes', label: 'Memes' },
  { id: 'effects', label: 'Effects' },
  { id: 'backgrounds', label: 'Backgrounds' },
  { id: 'captions', label: 'Captions' },
  { id: 'gestures', label: 'Gesture Lab' },
  { id: 'creations', label: 'My Creations' },
  { id: 'device-check', label: 'Device Check' },
];

interface StudioNavigationProps {
  activeTab: StudioTab;
  onChange: (tab: StudioTab) => void;
}

export function StudioNavigation({ activeTab, onChange }: StudioNavigationProps) {
  return (
    <nav className="workspace-nav" aria-label="Main navigation">
      <div className="workspace-nav__links">
        {navigationItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={activeTab === item.id ? 'workspace-nav__link is-active' : 'workspace-nav__link'}
            aria-current={activeTab === item.id ? 'page' : undefined}
            aria-pressed={activeTab === item.id}
            onClick={() => onChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
