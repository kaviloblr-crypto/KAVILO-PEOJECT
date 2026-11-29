# KAVILO - Airport Cab

Customer booking demo and separate internal operations console.

## Customer demo
Open the GitHub Pages site and create bookings for City to Airport or Airport to City.

## Internal operations console
Open `/admin.html` directly. It is not linked from customer pages.

Admin can set flight landing time for airport arrivals and update status:
- On Time
- Delayed 30 mins: the active shared group pickup moves by 15 minutes.
- Delayed 1 hour+: that passenger is split into a separate next-group assignment; other group passengers remain grouped.

Shared airport arrivals are grouped by travel date and destination, with a 45-minute same-terminal window. T1/T2 mixed groups may be combined within 60 minutes; route stops are ordered by landing time. Admin sees the stop sequence and calculated pickup.

City-to-airport pickup calculation: flight departure time minus 2 hours airport buffer minus configured travel time (default 45 minutes). Admin can adjust travel time per booking.

## Demo storage limitation
This GitHub Pages build uses browser localStorage as a simulated data store. Customer and Admin views share records only in the same browser profile/device. It is suitable for an end-to-end concept demo, not production operations or private customer data. There is no authentication, server database, SMS, live flight feed, or cross-device synchronization. Deploy a protected API and database before real customer use.
