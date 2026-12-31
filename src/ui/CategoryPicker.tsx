import type { CategoryId } from '../parser/categories';
import { CategoryGrid } from './CategoryGrid';
import { Sheet, SheetScroll, useSheet } from './Sheet';

/** ხარჯის კატეგორიის არჩევა დიდი ფილებით. */
export function CategoryPicker({ selected, onPick, onClose }: { selected: CategoryId; onPick: (id: CategoryId) => void; onClose: () => void }) {
  const sheet = useSheet(onClose);
  return (
    <Sheet title="კატეგორია" name="კატეგორიის არჩევა" sheet={sheet} full>
      <SheetScroll>
        <CategoryGrid selected={selected} onPick={(id) => { onPick(id); sheet.close(); }} />
      </SheetScroll>
    </Sheet>
  );
}
