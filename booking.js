const bookingForm = document.getElementById('bookingForm');
const result = document.getElementById('result');
const resultContent = document.getElementById('resultContent');
const dateInput = document.getElementById('appointmentDate');
const businessPhone = '4028741672';

const prices = {
  cash: { '30': 40, '60': 70, '90': 110, '120': 140 },
  card: { '30': 42, '60': 73, '90': 115, '120': 146 }
};

function getTodayValue() {
  const today = new Date();
  const offsetDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000);
  return offsetDate.toISOString().split('T')[0];
}

function getDateParts(dateValue) {
  const [year, month, day] = dateValue.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function getDayName(dateValue) {
  return getDateParts(dateValue).toLocaleDateString('en-US', { weekday: 'long' });
}

function formatDate(dateValue) {
  return getDateParts(dateValue).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

function isValidTime(dateValue, time) {
  const [hour, minute] = time.split(':').map(Number);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return false;

  const minutesSinceMidnight = hour * 60 + minute;
  const isSunday = getDateParts(dateValue).getDay() === 0;

  if (isSunday) {
    return minutesSinceMidnight >= 12 * 60 && minutesSinceMidnight <= 19 * 60;
  }

  return minutesSinceMidnight >= 9 * 60 && minutesSinceMidnight <= 21 * 60 + 30;
}

function buildSmsLink(message) {
  return `sms:${businessPhone}?body=${encodeURIComponent(message)}`;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  }[character]));
}

function showConfirmation({ name, service, duration, specialist, formattedDate, time, price, autoNotified, smsLink }) {
  bookingForm.style.display = 'none';
  result.style.display = 'block';

  const statusLine = autoNotified
    ? '<p style="margin-top: 20px; color: #15803d;">We got your request and have been notified automatically. We\'ll call or text you to confirm.</p>'
    : `<p style="margin-top: 20px; font-style: italic; color: #666;">We could not reach our booking system automatically. Please tap below to text us your request directly.</p>
       <a class="cta-btn sms-ready-btn" href="${smsLink}">Continue Appointment Request</a>
       <p class="sms-fallback">If your phone does not open automatically, tap the button above.</p>`;

  resultContent.innerHTML = `
    <h3 style="color: #15803d; margin-top: 0;">Appointment Request Ready</h3>
    <p><strong>Name:</strong> ${escapeHtml(name)}</p>
    <p><strong>Service:</strong> ${escapeHtml(service)}</p>
    <p><strong>Duration:</strong> ${duration} minutes</p>
    <p><strong>Specialist:</strong> ${escapeHtml(specialist)}</p>
    <p><strong>Date:</strong> ${escapeHtml(formattedDate)} at ${escapeHtml(time)}</p>
    <p><strong>Total Price:</strong> $${price.toFixed(2)}</p>
    ${statusLine}
  `;
}

// Flip to true once the Cloudflare Worker (hawaii-massage-worker/) is
// deployed with real Twilio secrets and BOOKING_API_URL below is filled in.
const RESERVATIONS_ENABLED = false;
const BOOKING_API_URL = 'https://REPLACE_ME.workers.dev/book';

if (RESERVATIONS_ENABLED) {
  dateInput.min = getTodayValue();

  bookingForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const name = document.getElementById('name').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const service = document.getElementById('service').value;
    const duration = document.getElementById('duration').value;
    const specialist = document.getElementById('specialist').value;
    const payment = document.querySelector('input[name="payment"]:checked').value;
    const appointmentDate = dateInput.value;
    const time = document.getElementById('time').value;
    const notes = document.getElementById('notes').value.trim();

    if (!isValidTime(appointmentDate, time)) {
      const dayName = getDayName(appointmentDate);
      const hours = dayName === 'Sunday' ? '12:00 PM - 7:00 PM' : '9:00 AM - 9:30 PM';
      alert(`Sorry, ${time} is outside our opening hours for ${dayName}. Please choose a time between ${hours}.`);
      return;
    }

    const price = prices[payment][duration];
    const formattedDate = formatDate(appointmentDate);

    const submitButton = bookingForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = 'Submitting...';

    let autoNotified = false;
    try {
      const response = await fetch(BOOKING_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          service,
          duration,
          specialist,
          payment,
          date: formattedDate,
          time,
          notes: notes || 'None'
        })
      });
      autoNotified = response.ok;
    } catch (error) {
      autoNotified = false;
    }

    const message = [
      'Hi Hawaii Massage, I would like to request an appointment.',
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Service: ${service}`,
      `Duration: ${duration} minutes`,
      `Specialist: ${specialist}`,
      `Date: ${formattedDate}`,
      `Time: ${time}`,
      `Payment: ${payment.toUpperCase()}`,
      `Estimated price: $${price.toFixed(2)}`,
      `Notes: ${notes || 'None'}`
    ].join('\n');

    showConfirmation({
      name,
      service,
      duration,
      specialist,
      formattedDate,
      time,
      price,
      autoNotified,
      smsLink: buildSmsLink(message)
    });

    submitButton.disabled = false;
    submitButton.textContent = 'Reserve My Appointment';
  });
} else {
  bookingForm.innerHTML = `
    <div style="text-align: center; padding: 10px 0;">
      <h3 style="color: #0d7b6b; margin-top: 0;">Online Booking Coming Soon</h3>
      <p>We're still setting up our online reservation system. In the meantime, please call or text us to book your appointment.</p>
      <a class="cta-btn" href="tel:4028741672">Call (402) 874-1672</a>
    </div>
  `;
}
