import type { Salary } from './salary.ts';
import type { Summary } from './summary.ts';

// ღიმილი მთავარ გვერდზე: რკალი მთელი ფულია, ფერადი ნაწილი უკვე დახარჯული, დანარჩენი კი დარჩენილი.

export type Smile = {
  /** რა თანხას უდრის მთელი რკალი */ whole: number;
  /** null — შემოსავალი ჯერ არ ჩანს და დარჩენილს ვერ ვიტყვით */ left: number | null;
  /** რა ნაწილი დარჩა: ღიმილის სიღრმე */ share: number;
};

/** მიმდინარე თვეში ხელფასით ვითვლით, სხვა თვეში და ხელფასის გარეშე კი შემოსავლით. */
export function smileOf({ isCurrent, out, in: income }: Pick<Summary, 'isCurrent' | 'out' | 'in'>, salary: Salary | null): Smile {
  const spent = out.total;
  if (isCurrent && salary) return { whole: spent + salary.left, left: salary.left, share: Math.min(1, salary.left / salary.amount) };
  if (income.total > 0) {
    const left = Math.max(0, income.total - spent);
    return { whole: spent + left, left, share: left / income.total };
  }
  return { whole: spent, left: null, share: 0.4 };
}
