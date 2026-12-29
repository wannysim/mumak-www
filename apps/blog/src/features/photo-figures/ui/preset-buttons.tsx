import { useTranslations } from 'next-intl';

import { Button } from '@mumak/ui/components/button';

function PresetButtons<Name extends string>({
  names,
  active,
  onSelect,
}: {
  names: Name[];
  active: Name | undefined;
  onSelect: (name: Name) => void;
}) {
  const t = useTranslations('toneCurve');

  return (
    <div role="group" aria-label={t('presets')} className="mb-4 flex flex-wrap gap-2">
      {names.map(name => (
        <Button
          key={name}
          size="sm"
          variant={active === name ? 'secondary' : 'ghost'}
          aria-pressed={active === name}
          onClick={() => onSelect(name)}
        >
          {t(`preset.${name as string}`)}
        </Button>
      ))}
    </div>
  );
}

export { PresetButtons };
