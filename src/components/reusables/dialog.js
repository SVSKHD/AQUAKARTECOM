import { XMarkIcon } from "@heroicons/react/24/outline";
import AquaSheet from "./AquaSheet";

// Sign-in, address, profile, enquiry and prompt dialogs: a bottom sheet on
// phones (drag down to close), a centred dialog from 640px. `title` names the
// dialog for screen readers; the content renders its own heading.
// Callers also pass `onConfirm` / `actions`; they were never rendered.
const AquaResponsiveDialog = ({ open, close, title, children }) => (
  <AquaSheet
    open={open}
    onClose={close}
    desktopPlacement="center"
    widthClass="max-w-md"
    zIndex={90}
    label={typeof title === "string" && title ? title : "Dialog"}
  >
    {() => (
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 sm:pt-5">
        <div className="absolute right-3 top-2 sm:right-4 sm:top-4">
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[rgba(11,22,40,0.05)] text-slate-500 transition-[background-color,color,transform] duration-150 hover:bg-[rgba(11,22,40,0.09)] hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] active:scale-[0.94]"
            onClick={close}
          >
            <span className="sr-only">Close</span>
            <XMarkIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-1 sm:mt-2">{children}</div>
      </div>
    )}
  </AquaSheet>
);

export default AquaResponsiveDialog;
