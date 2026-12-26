// The apps a visitor can pick for each job, and how four answers turn into a suggested set.
// Names only: these are other companies' products. What each one can connect to depends on the customer's plan, so check before quoting.
window.connectedBoardStack = (() => {
  const slots = {
    suite: { label: 'Mail and calendar', apps: { ms: 'Microsoft 365', google: 'Google Workspace' } },
    chat: { label: 'Team chat', apps: { teams: 'Teams', slack: 'Slack', gchat: 'Google Chat' } },
    crm: { label: 'Customers and jobs', apps: { notion: 'Notion', hubspot: 'HubSpot', jobber: 'Jobber', housecall: 'Housecall Pro', airtable: 'Airtable', monday: 'monday.com', salesforce: 'Salesforce', servicetitan: 'ServiceTitan', zoho: 'Zoho CRM' } },
    phone: { label: 'Calls and texts', apps: { quo: 'Quo', ringcentral: 'RingCentral', dialpad: 'Dialpad', twilio: 'Twilio' } },
    book: { label: 'Online booking', apps: { calendly: 'Calendly', square: 'Square Appointments', acuity: 'Acuity', jobber: 'Jobber', housecall: 'Housecall Pro' } },
    pay: { label: 'Payments', apps: { stripe: 'Stripe', square: 'Square', paypal: 'PayPal', clover: 'Clover' } },
    books: { label: 'Bookkeeping', apps: { quickbooks: 'QuickBooks', xero: 'Xero', freshbooks: 'FreshBooks', wave: 'Wave' } },
    files: { label: 'Files and photos', apps: { onedrive: 'OneDrive', drive: 'Google Drive', dropbox: 'Dropbox', companycam: 'CompanyCam' } }
  };
  const colors = { 'Microsoft 365': '#0f6cbd', Outlook: '#0f6cbd', 'Google Workspace': '#c5221f', Gmail: '#c5221f', 'Google Calendar': '#0b57d0', Teams: '#5b5fc7', Slack: '#4a154b', 'Google Chat': '#0b7a3b', Notion: '#2f2e2b', HubSpot: '#c2410c', Jobber: '#2f7a12', 'Housecall Pro': '#1a5fd0', Airtable: '#8a4b08', Calendly: '#0b63e5', 'Square Appointments': '#1b1b1b', Acuity: '#315b7d', Stripe: '#533afd', Square: '#1b1b1b', PayPal: '#003087', QuickBooks: '#227a1e', Xero: '#0b7391', Clover: '#1e7a34', FreshBooks: '#0a66b7', Wave: '#1c49c2', 'monday.com': '#5a3bd1', Salesforce: '#0b5cab', ServiceTitan: '#0d3b66', 'Zoho CRM': '#b3261e', Quo: '#4b2fc9', RingCentral: '#b34700', Dialpad: '#6c3dc4', Twilio: '#c2182b', OneDrive: '#0f6cbd', 'Google Drive': '#1a7a43', Dropbox: '#0a56e0', CompanyCam: '#1f5fbf', Weather: '#3f73a8' };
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
      phone: big ? ['ringcentral', 'Extensions and call routing for a bigger team.'] : ['quo', 'One shared number anyone can pick up.'],
      books: ['quickbooks', 'Your bookkeeper may well use it already.'],
      files: field ? ['companycam', 'Job photos, sorted by address.'] : suite === 'ms' ? ['onedrive', 'Comes with Microsoft 365.'] : ['drive', 'Comes with Google Workspace.']
    };
  }
  return { slots, colors, questions, suggest };
})();
