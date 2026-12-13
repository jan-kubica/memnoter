import { Kbd } from "@/components/ui/kbd";
import { capabilities } from "@/lib/backend";
import { action, formatKeys, HOME_ACTION_IDS } from "@/lib/shortcuts";

const HOME_ACTIONS = HOME_ACTION_IDS.map(action);
const MAC_NAVIGATION_ACTIONS = ["navigation.back", "navigation.forward"].map(action);

export function ShortcutList() {
  const actions = capabilities.nativeMenu ? [...HOME_ACTIONS, ...MAC_NAVIGATION_ACTIONS] : HOME_ACTIONS;
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 sm:gap-x-4 text-sm">
      {actions.map(({ keys, title }) => (
        <div key={title} className="contents">
          <dt><Kbd>{formatKeys(keys)}</Kbd></dt>
          <dd className="[overflow-wrap:anywhere]">{title}</dd>
        </div>
      ))}
    </dl>
  );
}
