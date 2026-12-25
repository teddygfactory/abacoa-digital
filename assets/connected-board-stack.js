// The apps a visitor can pick for each job, and how four answers turn into a suggested set.
// Names only: these are other companies' products. What each one can connect to depends on the customer's plan, so check before quoting.
window.connectedBoardStack = (() => {
  const slots = {
    suite: { label: 'Mail and calendar', apps: { ms: 'Microsoft 365', google: 'Google Workspace' } },
    chat: { label: 'Team chat', apps: { teams: 'Teams', slack: 'Slack', gchat: 'Google Chat' } },
    crm: { label: 'Customers and jobs', apps: { notion: 'Notion', hubspot: 'HubSpot', jobber: 'Jobber', housecall: 'Housecall Pro', airtable: 'Airtable' } },
    book: { label: 'Online booking', apps: { calendly: 'Calendly', square: 'Square Appointments', acuity: 'Acuity', jobber: 'Jobber', housecall: 'Housecall Pro' } },
    pay: { label: 'Payments', apps: { stripe: 'Stripe', square: 'Square', paypal: 'PayPal' } },
    books: { label: 'Bookkeeping', apps: { quickbooks: 'QuickBooks', xero: 'Xero' } }
  };
  const colors = { 'Microsoft 365': '#0f6cbd', Outlook: '#0f6cbd', 'Google Workspace': '#c5221f', Gmail: '#c5221f', 'Google Calendar': '#0b57d0', Teams: '#5b5fc7', Slack: '#4a154b', 'Google Chat': '#0b7a3b', Notion: '#2f2e2b', HubSpot: '#c2410c', Jobber: '#2f7a12', 'Housecall Pro': '#1a5fd0', Airtable: '#8a4b08', Calendly: '#0b63e5', 'Square Appointments': '#1b1b1b', Acuity: '#315b7d', Stripe: '#533afd', Square: '#1b1b1b', PayPal: '#003087', QuickBooks: '#227a1e', Xero: '#0b7391', Texts: '#1273ea', Weather: '#3f73a8' };
  const questions = {
    place: ['Where does the work happen?', { field: 'At the customer’s place', shop: 'At our place', desk: 'Mostly phone and online' }],
    team: ['How many of you are there?', { solo: 'Just me', small: '2 to 10', big: 'More than 10' }],
    mail: ['What do you use for email?', { google: 'Gmail', ms: 'Outlook', other: 'Something else' }],
    first: ['What would help most?', { customers: 'Keeping track of jobs', invoices: 'Getting paid', inbox: 'Answering people' }]
  };
  // Returns one app and one plain reason for each job.
  function suggest({ place, team, mail }) {
    const suite = mail === 'other' ? (team === 'big' ? 'ms' : 'google') : mail, field = place === 'field', big = team === 'big';
    return {
      suite: [suite, mail === 'other' ? 'Mail and calendar in one place, on any phone.' : 'You already know it, so it stays.'],
      chat: suite === 'ms' ? ['teams', 'Works side by side with Outlook.'] : team === 'solo' ? ['gchat', 'Comes with Google Workspace.'] : ['slack', 'A separate channel for each crew or job.'],
      crm: field ? big ? ['housecall', 'Made for bigger crews. Connecting it needs their MAX plan.'] : ['jobber', 'Made for quotes, visits and invoices on the road.'] : place === 'desk' && team !== 'solo' ? ['hubspot', 'Keeps every inquiry and its next step together.'] : team === 'solo' ? ['notion', 'One simple page for each customer.'] : ['airtable', 'One list the whole front desk can share.'],
      book: field ? big ? ['housecall', 'Already part of Housecall Pro. One less app.'] : ['jobber', 'Already part of Jobber. One less app.'] : place === 'shop' ? ['square', 'Same account as your payments.'] : ['calendly', 'People pick a time from a link.'],
      pay: place === 'shop' ? ['square', 'Cards at the counter and links by text.'] : ['stripe', 'Payment links you can text or email.'],
      books: ['quickbooks', 'Your bookkeeper may well use it already.']
    };
  }
  return { slots, colors, questions, suggest };
})();
