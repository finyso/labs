from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('shop', '0003_banner_historyyear_partner_requisite_and_more')]
    operations = [migrations.AddField(model_name='contact', name='website', field=models.URLField(blank=True))]
