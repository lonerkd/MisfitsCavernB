# /editor first-load budget 660 to 640 kB (pack 53 slice 4)

Measured on main after the lazy Board and Outline views (#2070) and the bundle attribution (#2055): `/editor` is **622.3 kB gz** first load (`npm run budget`, webpack build). The budget was 660 kB (6% over); it is now **640 kB** (2.8% headroom, the rest of the budget file keeps its +10%), so a change that adds about 18 kB to the editor fails CI instead of passing unseen. Nothing blocked the tighter figure. The brief called the old budget 700 kB; the file held 660.

Where the weight is (attribution, 2027-01-02): next 134 kB, components/editor 83, lib/os 55, lib/scriptos 53, motion-dom 32. Next candidates are the Studio's `lib/os` split (front door lane) and motion-dom; the script editor's readings stay with the held lane.
