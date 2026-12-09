"""Страницы и серверные операции лабораторной №3."""
import re
from datetime import date
from urllib.parse import urlsplit
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.http import require_http_methods, require_POST
from .models import Contact, Employee, CompanyInfo


def lab3(request):
    return render(request, 'shop/lab3.html')


def team(request):
    return render(request, 'shop/team.html')


def valid_phone(value):
    return bool(re.fullmatch(r'(?:\+375\s*(?:\(\d{2}\)|\d{2})|8\s*(?:\(0\d{2}\)|0\d{2}))(?:[ -]*\d){7}', value))


def valid_url(value):
    try:
        url = urlsplit(value)
        return url.scheme in ('http', 'https') and bool(url.hostname) and bool(re.search(r'\.(php|html)$', value))
    except ValueError:
        return False


def contact_data(contact):
    employee = contact.employee
    return dict(id=contact.pk, name=employee.name, photo=employee.photo.url if employee.photo else '/static/images/logo.png',
                responsibilities=contact.responsibilities, phone=contact.work_phone,
                email=contact.work_email, website=contact.website)


@require_http_methods(['GET', 'POST'])
def contacts_api(request):
    if request.method == 'GET':
        return JsonResponse({'contacts': [contact_data(c) for c in Contact.objects.select_related('employee').order_by('pk')]})
    if not request.user.is_staff:
        return JsonResponse({'error': 'Добавлять сотрудников может администратор.'}, status=403)
    fields = {key: request.POST.get(key, '').strip() for key in ('name', 'photo', 'responsibilities', 'phone', 'email', 'website')}
    errors = {}
    if not fields['name'] or len(fields['name']) > 100:
        errors['name'] = 'Введите ФИО до 100 символов.'
    if not fields['responsibilities']:
        errors['responsibilities'] = 'Введите описание работы.'
    if not valid_phone(fields['phone']) or len(fields['phone']) > 20:
        errors['phone'] = 'Введите белорусский телефон в допустимом формате.'
    if not valid_url(fields['website']) or len(fields['website']) > 200:
        errors['website'] = 'URL должен начинаться с http(s):// и оканчиваться .php или .html.'
    try:
        validate_email(fields['email'])
    except ValidationError:
        errors['email'] = 'Некорректная почта.'
    photo = request.FILES.get('photo')
    if not photo or photo.size > 5 * 1024 * 1024:
        errors['photo'] = 'Нужно изображение размером до 5 МБ.'
    else:
        from PIL import Image, UnidentifiedImageError
        try:
            image = Image.open(photo)
            if image.format not in ('JPEG', 'PNG', 'WEBP'):
                raise ValueError()
            image.verify()
            photo.seek(0)
        except (UnidentifiedImageError, OSError, ValueError):
            errors['photo'] = 'Допустимы изображения JPEG, PNG, WebP.'
    if errors:
        return JsonResponse({'errors': errors}, status=400)
    with transaction.atomic():
        employee = Employee.objects.create(name=fields['name'], phone=fields['phone'], email=fields['email'],
                                           position='confectioner', date_of_birth=date(1990, 1, 1), photo=photo)
        contact = Contact.objects.create(employee=employee, work_phone=fields['phone'], work_email=fields['email'],
                                         responsibilities=fields['responsibilities'], website=fields['website'])
    return JsonResponse({'contact': contact_data(contact)}, status=201)


@require_POST
def slider_settings(request):
    if not request.user.is_staff:
        return JsonResponse({'error': 'Только для администратора.'}, status=403)
    try:
        delay = int(request.POST.get('delay', ''))
        if not 1 <= delay <= 60:
            raise ValueError()
    except ValueError:
        return JsonResponse({'error': 'Интервал должен быть целым числом от 1 до 60 секунд.'}, status=400)
    CompanyInfo.objects.update_or_create(key='slider_delay', defaults={'value': str(delay)})
    return JsonResponse({'delay': delay})
