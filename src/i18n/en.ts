/**
 * English messages: the source of truth for message keys. Other languages are typed against
 * this object, so a missing or misspelled key is a compile error.
 *
 * Plain language on purpose: recipients are the general public on a phone, often in a hurry.
 */
export const en = {
  'app.skipToContent': 'Skip to main content',
  'app.homeLink': 'Jitsu package tracking',
  'nav.back': 'Back',
  'lang.label': 'Language',
  'theme.dark': 'Dark mode',

  // Lookup
  'lookup.title': 'Track your package',
  'lookup.intro': 'Enter the tracking code from your text message.',
  'lookup.label': 'Tracking code',
  'lookup.hint': 'It looks like JT-1004.',
  'lookup.submit': 'Track package',
  'lookup.error.EMPTY': 'Enter your tracking code.',
  'lookup.error.INVALID_FORMAT':
    'Tracking codes start with “JT-” followed by numbers, for example JT-1004.',
  'lookup.demoCodes': 'Demo trackings',
  'lookup.demoNote':
    'Sample data from the mock API, with the status each scenario starts in. Postal codes are for the verification step.',
  'lookup.postalCode': 'postal code {code}',
  'lookup.suggestions.label': 'Suggested tracking codes',
  'lookup.suggestions.loading': 'Searching…',
  'lookup.suggestions.empty': 'No matching demo tracking.',
  'lookup.suggestions.count_one': '{count} suggestion. Use the up and down arrows to choose.',
  'lookup.suggestions.count_other': '{count} suggestions. Use the up and down arrows to choose.',

  // Page states
  'tracking.loading': 'Loading your tracking…',
  'tracking.slow': 'The connection is slow. Still trying…',
  'tracking.notFound.title': 'We can’t find {code}',
  'tracking.notFound.body':
    'Check the code in your text message. New shipments can take a little while to appear.',
  'tracking.invalid.title': '“{code}” isn’t a tracking code',
  'tracking.invalid.body': 'Tracking codes look like JT-1004.',
  'tracking.otherCode': 'Enter a different code',
  'tracking.error.title': 'We couldn’t load your tracking',
  'tracking.error.body': 'This is usually a weak connection. Your delivery is not affected.',
  'tracking.retry': 'Try again',
  'tracking.staleData': 'We couldn’t refresh this page. Showing the latest information we have.',
  'offline.banner': 'You’re offline. This page will update when you’re back online.',

  // Headline
  'headline.arriving.relative': 'Arriving {day} between {start} and {end}',
  'headline.arriving.date': 'Arriving on {date} between {start} and {end}',
  'headline.arriving.relativeAround': 'Arriving {day} around {time}',
  'headline.arriving.dateAround': 'Arriving on {date} around {time}',
  'headline.arriving.crossDay': 'Arriving {window}',
  'headline.driverOnTheWay': 'Your driver {name} is on the way',
  'headline.runningLate': 'Running a little late',
  'headline.delivered.today': 'Delivered at {time}',
  'headline.delivered.relative': 'Delivered {day} at {time}',
  'headline.delivered.date': 'Delivered on {date} at {time}',
  'headline.delivered.unknown': 'Delivered',
  'headline.failedAttempt': 'We couldn’t deliver your package',

  'detail.LABEL_CREATED': '{sender} has prepared your package. We’ll pick it up soon.',
  'detail.AT_WAREHOUSE': 'Your package from {sender} is at our facility, waiting to go out.',
  'detail.OUT_FOR_DELIVERY': 'Your package from {sender} is on its way.',
  'detail.runningLate': 'Your package is still out for delivery. It was expected {window}.',
  'detail.DELIVERED': 'Your package from {sender} has been delivered.',
  'detail.FAILED_ATTEMPT': 'The driver tried to deliver your package from {sender} {when}.',
  'detail.window': 'Delivery window',
  'when.relative': '{day} at {time}',
  'when.date': 'on {date} at {time}',

  // Statuses and events
  'status.LABEL_CREATED': 'Label created',
  'status.AT_WAREHOUSE': 'At warehouse',
  'status.OUT_FOR_DELIVERY': 'Out for delivery',
  'status.DELIVERED': 'Delivered',
  'status.FAILED_ATTEMPT': 'Delivery attempted',
  'status.RESCHEDULED': 'Rescheduled',
  'progress.label': 'Delivery progress',
  'progress.complete': 'done',
  'progress.current': 'current step',
  'progress.upcoming': 'not yet',
  'progress.failed': 'unsuccessful',
  'timeline.title': 'Tracking history',

  // Live connection
  'connection.live': 'Live',
  'connection.connecting': 'Connecting…',
  'connection.reconnecting': 'Reconnecting…',
  'connection.paused': 'Paused',
  'connection.offline': 'Offline',
  'connection.closed': 'Up to date',
  'connection.hint': 'Updates appear here automatically.',

  // Map
  'map.title': 'Map',
  'map.description': 'Map centered on your delivery address.',
  'map.driverDistance': '{name} is about {distance} away.',
  'map.driverHidden': 'We’ll show {name} on the map when they’re nearby.',
  'map.driverHiddenAnonymous': 'We’ll show your driver on the map when they’re nearby.',
  'map.notOutForDelivery': 'You’ll see your driver here on delivery day, once they’re nearby.',
  'map.unavailable': 'The map couldn’t be loaded.',
  'map.attribution': '© OpenStreetMap contributors',

  // Announcements (screen readers)
  'announce.driverNearby': 'Your driver {name} is nearby.',
  'announce.outForDelivery': 'Your package is out for delivery.',
  'announce.delivered': 'Your package has been delivered.',
  'announce.failedAttempt': 'The driver couldn’t deliver your package.',

  // Self-service
  'manage.title': 'Manage your delivery',
  'lock.editPreferences.OUT_FOR_DELIVERY':
    'Too late to change instructions - your package is already out for delivery.',
  'lock.editPreferences.DELIVERY_ATTEMPTED':
    'Instructions can’t be changed after a delivery attempt. You can still choose a new delivery day.',
  'lock.reschedule.OUT_FOR_DELIVERY':
    'Too late to reschedule - your package is already out for delivery.',
  'lock.reschedule.RESCHEDULE_LIMIT_REACHED':
    'You’ve already rescheduled this delivery twice, which is the limit. Contact {sender} if you need more help.',
  'lock.reschedule.NO_AVAILABLE_DATES': 'There are no other delivery days available right now.',
  'lock.viewProofOfDelivery.NO_PROOF_OF_DELIVERY': 'No delivery photo was taken for this package.',
  'lock.generic': 'This change is no longer possible.',
  'lock.changedMeanwhile': 'Your delivery changed in the meantime.',

  'action.verifyToContinue': 'Confirm it’s you',
  'action.error.network':
    'We couldn’t reach Jitsu. Check your connection and try again. This page now shows the latest status, in case it went through.',
  'action.error.generic': 'Something went wrong. Please try again.',
  'action.cancel': 'Cancel',

  // Preferences
  'preferences.title': 'Delivery instructions',
  'preferences.privateHint':
    'Tell the driver where to leave your package. Instructions are private, so we ask you to confirm it’s you first.',
  'preferences.unlock': 'View or change',
  'preferences.change': 'Change',
  'preferences.none': 'No instructions yet.',
  'preferences.instructions': 'Instructions for the driver',
  'preferences.instructionsHint': 'For example: “Leave it behind the blue gate.”',
  'preferences.counter': '{count}/{max}',
  'preferences.remaining': '{count} characters left',
  'preferences.over': '{count} characters over the limit',
  'preferences.tooLong': 'Please shorten your instructions to {max} characters.',
  'preferences.safePlace': 'Safe place to leave it',
  'preferences.safePlace.NONE': 'Nowhere, hand it to me',
  'preferences.safePlace.PORCH': 'Front porch',
  'preferences.safePlace.BACK_DOOR': 'Back door',
  'preferences.safePlace.GARAGE': 'Garage',
  'preferences.safePlace.MAILROOM': 'Mailroom',
  'preferences.leaveWithNeighbor': 'OK to leave it with a neighbor',
  'preferences.neighborYes': 'Can be left with a neighbor',
  'preferences.save': 'Save instructions',
  'preferences.saving': 'Saving…',
  'preferences.saved': 'Your delivery instructions are saved.',
  'preferences.loadError': 'We couldn’t load your instructions.',

  // Reschedule
  'reschedule.title': 'Delivery day',
  'reschedule.current': 'Currently {window}',
  'reschedule.start': 'Choose another day',
  'reschedule.legend': 'Pick a new delivery day',
  'reschedule.left_one': 'You can reschedule {count} more time.',
  'reschedule.left_other': 'You can reschedule {count} more times.',
  'reschedule.continue': 'Continue',
  'reschedule.pickOne': 'Choose a day first.',
  'reschedule.confirmTitle': 'Move your delivery to {date}?',
  'reschedule.confirmNote_one': 'After this you’ll have {count} reschedule left.',
  'reschedule.confirmNote_other': 'After this you’ll have {count} reschedules left.',
  'reschedule.confirm': 'Yes, reschedule',
  'reschedule.back': 'Back',
  'reschedule.submitting': 'Rescheduling…',
  'reschedule.done': 'Rescheduled. Your new delivery window is {window}.',

  // Proof of delivery
  'pod.title': 'Proof of delivery',
  'pod.lockedHint':
    'The delivery photo may show your home, so we ask you to confirm it’s you before showing it.',
  'pod.reveal': 'View delivery photo',
  'pod.loading': 'Loading the delivery photo…',
  'pod.photoAlt': 'Photo taken by the driver when delivering your package',
  'pod.photoError': 'The photo couldn’t be loaded.',
  'pod.receivedBy': 'Received by',
  'pod.deliveredAt': 'Delivered',

  // Verification
  'verify.title': 'Confirm it’s you',
  'verify.purpose.viewProofOfDelivery':
    'Enter the postal code of the delivery address to see the delivery photo.',
  'verify.purpose.editPreferences':
    'Enter the postal code of the delivery address to see or change your instructions.',
  'verify.purpose.reschedule':
    'Enter the postal code of the delivery address to choose a new delivery day.',
  'verify.expired':
    'For your security, your confirmation has expired. Enter the postal code again to continue; nothing you entered is lost.',
  'verify.postalCode': 'Postal code',
  'verify.submit': 'Confirm',
  'verify.submitting': 'Checking…',
  'verify.error.empty': 'Enter the postal code.',
  'verify.error.wrong':
    'That postal code doesn’t match this delivery. Please check it and try again.',
  'verify.error.server': 'We couldn’t check your postal code right now. Please try again.',
  'verify.error.network': 'We couldn’t reach Jitsu. Check your connection and try again.',

  'validation.TOO_LONG': 'This is too long.',
  'validation.INVALID_OPTION': 'Choose one of the options.',
  'validation.INVALID_TYPE': 'This value isn’t valid.',
  'validation.DATE_NOT_AVAILABLE': 'That day is no longer available. Please pick another one.',
  'validation.INVALID_DATE': 'Please pick one of the available days.',
  'validation.generic': 'Some details weren’t accepted. Please check them and try again.',

  // Footer
  'footer.sender': 'Shipped by',
  'footer.trackingCode': 'Tracking code',
  'footer.deliveringTo': 'Delivering to {name}',
  'footer.deliveredBy': 'Delivered by Jitsu',

  // Widget
  'widget.viewDetails': 'View full tracking',
  'widget.unavailable': 'Tracking is unavailable right now.',
  'widget.notFound': 'We can’t find this tracking code.',

  // 404
  'notFound.title': 'Page not found',
  'notFound.back': 'Track a package',
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
