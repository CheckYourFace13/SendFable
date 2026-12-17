import { LIST_SIZE_CHECKED, LIST_SIZE_COUNTS, LIST_SIZE_VENDORS, listSizeLabel } from "@/data/competitors/list-size-snapshot";
import { PLANS } from "@/lib/plans";

function sendfableAt(contacts: number): { price: string; plan: string } {
  if (contacts <= PLANS.FREE.contactCap) {
    return { price: `$${PLANS.FREE.monthlyPrice}`, plan: PLANS.FREE.name };
  }
  if (contacts <= PLANS.STARTER.contactCap) {
    return { price: `$${PLANS.STARTER.monthlyPrice}/mo`, plan: PLANS.STARTER.name };
  }
  if (contacts <= PLANS.GROWTH.contactCap) {
    return { price: `$${PLANS.GROWTH.monthlyPrice}/mo`, plan: PLANS.GROWTH.name };
  }
  if (contacts <= PLANS.PRO.contactCap) {
    return { price: `$${PLANS.PRO.monthlyPrice}/mo`, plan: PLANS.PRO.name };
  }
  return { price: `$${PLANS.PRO_PLUS.monthlyPrice}/mo`, plan: PLANS.PRO_PLUS.name };
}

/** Server-rendered so the 500 / 2,500 / 10,000 rows are in the HTML. */
export function ListSizePriceTable() {
  return (
    <div className="mt-8 overflow-x-auto rounded-xl border border-ink/10">
      <table className="w-full min-w-[720px] text-left text-sm">
        <caption className="px-3 py-3 text-left text-xs text-ink/60">
          Monthly price by list size. Checked {LIST_SIZE_CHECKED}. SendFable prices match{" "}
          <a href="/pricing" className="text-coral hover:underline">
            /pricing
          </a>
          . Each other figure links to the page it came from.
        </caption>
        <thead className="bg-parchment text-ink/70">
          <tr>
            <th className="px-3 py-3 font-medium">List size</th>
            <th className="px-3 py-3 font-medium">SendFable</th>
            {LIST_SIZE_VENDORS.map((vendor) => (
              <th key={vendor.id} className="px-3 py-3 font-medium">
                {vendor.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LIST_SIZE_COUNTS.map((count) => {
            const ours = sendfableAt(count);
            return (
              <tr key={count} className="border-t border-ink/10 align-top">
                <td className="px-3 py-3 font-semibold text-ink">{listSizeLabel(count)} contacts</td>
                <td className="px-3 py-3 text-ink">
                  {ours.price}
                  <span className="mt-1 block text-xs text-ink/55">{ours.plan}</span>
                  <a href="/pricing" className="text-xs text-coral hover:underline">
                    SendFable pricing
                  </a>
                </td>
                {LIST_SIZE_VENDORS.map((vendor) => {
                  const quote = vendor.quotes[count];
                  return (
                    <td key={vendor.id} className="px-3 py-3 text-ink">
                      {quote.text}
                      <span className="mt-1 block text-xs text-ink/55">{quote.note}</span>
                      <a
                        href={vendor.pricingUrl}
                        className="text-xs text-coral hover:underline"
                        rel="nofollow noopener noreferrer"
                        target="_blank"
                      >
                        Source, checked {LIST_SIZE_CHECKED}
                      </a>
                      {vendor.detailUrl ? (
                        <>
                          {" "}
                          <a
                            href={vendor.detailUrl}
                            className="text-xs text-coral hover:underline"
                            rel="nofollow noopener noreferrer"
                            target="_blank"
                          >
                            Price list
                          </a>
                        </>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
